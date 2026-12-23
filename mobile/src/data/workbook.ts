import Papa from "papaparse";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { check } from "../../../shared/finance";

const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
function escapeText(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
export function printable(rows: string[][]) {
  const body = rows
    .map(
      (row, i) =>
        "<tr>" +
        row
          .map((s) => (i ? "<td>" + escapeText(s) + "</td>" : "<th>" + escapeText(s) + "</th>"))
          .join("") +
        "</tr>",
    )
    .join("");
  return (
    '<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:24px}body{font-family:sans-serif;color:#493628}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:10px}th,td{border-bottom:1px solid #d8c6b4;padding:5px;overflow-wrap:anywhere;text-align:left}th{background:#f1e5d8}tr{break-inside:avoid}</style></head><body><h1>Noto · Demo</h1><table>' +
    body +
    "</table></body></html>"
  );
}
export function workbook(rows: string[][], report = false) {
  const files: Record<string, Uint8Array> = {};
  function xml(name: string, body: string) {
    files[name] = strToU8('<?xml version="1.0" encoding="UTF-8"?>' + body);
  }
  function rel(name: string, type: string, to: string) {
    xml(
      name,
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/${type}" Target="${to}"/></Relationships>`,
    );
  }
  xml(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  );
  rel("_rels/.rels", "officeDocument", "xl/workbook.xml");
  rel("xl/_rels/workbook.xml.rels", "worksheet", "worksheets/sheet1.xml");
  xml(
    "xl/workbook.xml",
    `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="Noto" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  );
  // Only generated report amounts can be numbers. Preserve long values beyond Excel precision as text.
  const body = rows
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map((s, j) => {
            const amount =
              report &&
              ((i >= 1 && i <= 6 && j === 1) || (i >= 8 && j === 2)) &&
              /^-?\d+(\.\d{2})?$/.test(s);
            if (amount && s.replace(/\D/g, "").length <= 15)
              return (
                '<c r="' + String.fromCharCode(65 + j) + (i + 1) + '" t="n"><v>' + s + "</v></c>"
              );
            const value = !amount && /^[\s\uFEFF]*[=+@-]/.test(s) ? "'" + s : s;
            return (
              '<c r="' +
              String.fromCharCode(65 + j) +
              (i + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              escapeText(value) +
              "</t></is></c>"
            );
          })
          .join("") +
        "</row>",
    )
    .join("");
  xml(
    "xl/worksheets/sheet1.xml",
    '<worksheet xmlns="' +
      sheet +
      '"><cols><col min="1" max="12" width="21" customWidth="1"/></cols><sheetData>' +
      body +
      "</sheetData></worksheet>",
  );
  return zipSync(files);
}
function list<T>(v: T | T[] | undefined): T[] {
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
}
type Rich = { t?: string | { "#text": string }; r?: Rich | Rich[] };
function value(v?: Rich): string {
  if (!v) return "";
  return (typeof v.t === "string" ? v.t : (v.t?.["#text"] ?? "")) + list(v.r).map(value).join("");
}
type Cell = { "@_r"?: string; "@_t"?: string; v?: string; is?: Rich; f?: unknown };
function xlsx(bytes: Uint8Array) {
  let size = 0;
  const files = unzipSync(bytes, {
    filter: (part) => {
      if (!["xl/sharedStrings.xml", "xl/worksheets/sheet1.xml"].includes(part.name)) return false;
      size += part.originalSize;
      check(size <= 4000000, "Workbook too large");
      return true;
    },
  });
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    removeNSPrefix: true,
    trimValues: false,
  });
  function parse(path: string) {
    const xml = strFromU8(files[path]);
    check(
      !/<!DOCTYPE|<!ENTITY/i.test(xml) && XMLValidator.validate(xml) === true,
      "Unsupported XML",
    );
    return parser.parse(xml);
  }
  const strings = files["xl/sharedStrings.xml"]
    ? list<Rich>(parse("xl/sharedStrings.xml").sst.si).map(value)
    : [];
  const rows = list<{ c?: Cell | Cell[] }>(
    parse("xl/worksheets/sheet1.xml").worksheet.sheetData.row,
  );
  return rows.map((row) => {
    const result: string[] = [];
    for (const c of list(row.c)) {
      const ref = c["@_r"] ?? "";
      check(!ref || /^[A-Z]\d+$/.test(ref), "Unsupported column");
      const j = ref ? ref.charCodeAt(0) - 65 : result.length;
      check(j < 26 && result[j] === undefined, "Invalid cell");
      const kind = c["@_t"];
      result[j] =
        c.f !== undefined || kind === "e"
          ? "\u0000"
          : kind === "s"
            ? (strings[Number(c.v)] ?? "\u0000")
            : kind === "inlineStr"
              ? value(c.is)
              : (c.v ?? "");
    }
    return Array.from(result, (v) => v ?? "");
  });
}
export function table(bytes: Uint8Array, format: "csv" | "xlsx") {
  check(bytes.length > 0 && bytes.length <= 2000000, "Import size");
  let rows: string[][];
  if (format === "csv") {
    const parsed = Papa.parse<string[]>(strFromU8(bytes).replace(/^\uFEFF/, ""), {
      skipEmptyLines: "greedy",
      delimitersToGuess: [",", ";", "\t"],
    });
    check(!parsed.errors.length, "Invalid CSV");
    rows = parsed.data;
  } else rows = xlsx(bytes);
  check(
    rows.length > 1 &&
      rows.length <= 501 &&
      rows.every((r) => r.length <= 26 && r.every((s) => typeof s === "string" && s.length <= 512)),
    "Import size",
  );
  const headers = rows[0].map((s) => s.trim());
  check(
    headers.every((h) => h && !h.includes("\u0000")) && new Set(headers).size === headers.length,
    "Invalid headers",
  );
  return { headers, rows: rows.slice(1) };
}
