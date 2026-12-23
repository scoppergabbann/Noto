import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const tables =
  "profiles devices preferences accounts journal allocations budgets financial_goals liabilities installments instruments market_quotes recurring_rules occurrences sync_operations sync_changes attachments backups audit_logs".split(
    " ",
  );

async function session(role, uid, run) {
  try {
    return await db.transaction(async (tx) => {
      // SET ROLE alone leaves the bootstrap superuser as session_user.
      await tx.exec("SET LOCAL SESSION AUTHORIZATION " + role);
      await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
      return run(tx);
    });
  } finally {
    // PGlite reuses one connection even after a rejected operation.
    await db.exec("RESET SESSION AUTHORIZATION; RESET ROLE");
  }
}
const write = (uid, sql) => session("noto_writer", uid, (tx) => tx.exec(sql));
const read = (uid, sql) => session("authenticated", uid, (tx) => tx.query(sql));
const fails = (promise, code) => assert.rejects(promise, (e) => e.code === code);

before(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
  `);
  const sql = await readFile(
    new URL("../supabase/migrations/0001_noto.sql", import.meta.url),
    "utf8",
  );
  await db.exec(sql);
  // Mirror hosted Auth: EXECUTE is available, direct schema lookup is not.
  await db.exec("revoke usage on schema auth from noto_writer");
  await db.exec(
    await readFile(new URL("../supabase/migrations/0002_writer_identity.sql", import.meta.url), "utf8"),
  );
  for (const user of [a, b])
    await write(
      user,
      `
    insert into noto.profiles default values;
    insert into noto.preferences default values;
    insert into noto.devices(id) values ('phone');
    insert into noto.accounts(id,name,kind,currency) values ('cash','${user}','cashAccount','IDR');
    insert into noto.sync_operations(id,device_id,revision) values ('op1','phone',1);
    insert into noto.journal(event_id,version,operation_id,day,kind,currency,amount,account_id)
      values ('open',1,'op1','2027-01-31','opening','IDR',100000,'cash');
    insert into noto.attachments(id,event_id,event_version) values ('10000000-0000-4000-8000-000000000000','open',1);
    insert into noto.backups(id) values ('20000000-0000-4000-8000-000000000000');
  `,
    );
  await write(
    b,
    "insert into noto.accounts(id,name,kind,currency) values ('only-b','B','bank','IDR')",
  );
});
after(() => db.close());

test("only the writer can resolve the current identity through the bound helper", async () => {
  await fails(write(a, "select auth.uid()"), "42501");
  const lookup = "select noto.current_owner_id() as id";
  for (const uid of [a, b, null]) {
    const result = await session("noto_writer", uid, (tx) => tx.query(lookup));
    assert.deepEqual(result.rows, [{ id: uid }]);
  }
  await fails(read(a, lookup), "42501");
  await fails(session("anon", null, (tx) => tx.query(lookup)), "42501");
});

test("all tables enforce RLS and deny direct client mutations", async () => {
  const { rows } = await db.query(`
    select relname from pg_class where relnamespace='noto'::regnamespace and relkind='r'
    and relrowsecurity and relforcerowsecurity`);
  assert.deepEqual(rows.map((r) => r.relname).sort(), [...tables].sort());
  for (const table of tables) {
    const {
      rows: [r],
    } = await db.query(
      `select
      has_table_privilege('anon',oid,'select,insert,update,delete,truncate') as guest,
      has_table_privilege('authenticated',oid,'insert,update,delete,truncate') as client
      from pg_class where relnamespace='noto'::regnamespace and relname=$1`,
      [table],
    );
    assert.deepEqual(r, { guest: false, client: false });
  }
  await fails(
    session("anon", null, (tx) => tx.query("select * from noto.accounts")),
    "42501",
  );
  await fails(read(a, "delete from noto.journal"), "42501");
  await fails(read(a, "select * from noto.audit_logs"), "42501");
  await fails(read(a, "select * from noto.sync_operations"), "42501");
  await fails(read(a, "insert into noto.devices(id) values ('new')"), "42501");
  await fails(read(a, "update noto.accounts set name='x'"), "42501");
  await fails(
    session("authenticated", a, (tx) => tx.exec("set local role noto_writer")),
    "42501",
  );
  await fails(write(null, "insert into noto.devices(id) values ('new')"), "42501");
  assert.equal((await read(null, "select * from noto.accounts")).rows.length, 0);
});

test("identical local keys remain isolated between owners", async () => {
  for (const uid of [a, b]) {
    for (const table of ["profiles", "journal", "attachments", "backups", "devices"]) {
      assert.deepEqual((await read(uid, "select owner_id from noto." + table)).rows, [
        { owner_id: uid },
      ]);
    }
  }
  assert.deepEqual((await read(a, "select name from noto.accounts")).rows, [{ name: a }]);
  await fails(write(a, `insert into noto.devices(owner_id,id) values ('${b}','fake')`), "42501");
  await write(a, `update noto.accounts set name='wrong' where owner_id='${b}'`);
  assert.equal((await read(b, "select name from noto.accounts where id='cash'")).rows[0].name, b);
  await fails(
    write(a, `update noto.devices set owner_id='${b}', id='new' where id='phone'`),
    "42501",
  );
  await fails(write(a, "delete from noto.profiles"), "42501");
});

test("rejects rounding and invalid currency, including amounts beyond JS safe integers", async () => {
  for (const [currency, amount] of [
    ["IDR", "1.1"],
    ["USD", "0.001"],
    ["USD", "9007199254740992"],
    ["IDR", "-1"],
    ["EUR", "100"],
  ]) {
    await fails(
      write(
        a,
        `insert into noto.budgets(month,category,currency,amount)
      values ('2027-01-01','food','${currency}',${amount})`,
      ),
      "23514",
    );
  }
  await write(
    a,
    "insert into noto.budgets(month,category,currency,amount) values ('2027-01-01','food','USD',123)",
  );
  assert.equal((await read(a, "select amount::int as cents from noto.budgets")).rows[0].cents, 123);
  assert.deepEqual((await read(b, "select * from noto.budgets")).rows, []);
});

test("references cannot attach to another owner's event or reuse a monthly occurrence", async () => {
  await write(
    b,
    `
    insert into noto.sync_operations(id,device_id,revision) values ('batch','phone',2);
    insert into noto.journal(event_id,version,operation_id,day,kind,currency,amount,account_id)
      values ('private',1,'batch','2027-02-01','expense','IDR',1200,'cash');
    insert into noto.recurring_rules(id,version,rule) values ('rule',1,'{}');
    insert into noto.occurrences(rule_id,due,status,event_id,event_version)
      values ('rule','2027-02-01','posted','private',1);
    insert into noto.sync_changes(revision,entity,entity_id,version)
      values (2,'journal','private',1);
  `,
  );
  await fails(
    write(a, "insert into noto.attachments(event_id,event_version) values ('private',1)"),
    "23503",
  );
  await fails(
    write(
      b,
      "insert into noto.occurrences(rule_id,due,status) values ('rule','2027-02-01','skipped')",
    ),
    "23505",
  );
  await fails(
    write(b, "insert into noto.sync_operations(id,device_id,revision) values ('skip','phone',4)"),
    "23503",
  );
  assert.deepEqual((await read(a, "select * from noto.sync_changes")).rows, []);
});

test("retries, revision gaps, cross-owner references and partial writes fail", async () => {
  const op = "insert into noto.sync_operations(id,device_id,revision) values ('op2','phone',2);";
  const post =
    "insert into noto.journal(event_id,version,operation_id,day,kind,currency,amount,account_id,destination_id) values ";
  await fails(
    write(a, "insert into noto.sync_operations(id,device_id,revision) values ('op1','phone',2)"),
    "23505",
  );
  await fails(
    write(a, op + post + "('t',1,'op2','2027-02-01','transfer','IDR',500,'cash','only-b')"),
    "23503",
  );
  await fails(
    write(a, op + post + "('t',1,'op2','2027-02-01','transfer','IDR',500,'cash','cash')"),
    "23514",
  );
  await fails(
    write(a, op + post + "('open',3,'op2','2027-02-01','opening','IDR',500,'cash',null)"),
    "23503",
  );
  await fails(
    write(a, op + post + "('t',1,'op2','2027-02-01','expense','USD',500,'cash',null)"),
    "23503",
  );
  await fails(write(a, "update noto.journal set amount=0"), "42501");
  assert.equal((await read(a, "select amount::text from noto.journal")).rows[0].amount, "100000");
  await write(a, op + post + "('open',2,'op2','2027-01-31','opening','IDR',90000,'cash',null)");
  assert.equal((await read(a, "select count(*)::int as n from noto.journal")).rows[0].n, 2);
});
