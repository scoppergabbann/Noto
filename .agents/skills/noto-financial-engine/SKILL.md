---
name: noto-financial-engine
description: Apply Noto financial rules and regression tests when modifying balances, allocations, transaction posting, card debt, installments, portfolios, FX, budgeting, reconciliation, reports, imports or sync.
---

# Noto financial engine

1. Read the project instructions, current domain code, existing tests and the current finance contract in mobile/docs/FINANCE.md or noto-kit/FINANCE.md. Identify the owner, account, event ID, currency, dates, source of truth and every view affected.
2. Write a failing example before changing behavior. Show previous and expected cash, outstanding debt, reserves, net worth, spending, period expense and settled cash flow. Treat missing prices and unknown history as unknown. Keep provisional policies configurable.
3. Model one economic event. Use explicit precision and rounding. Apply mutations atomically, validate ownership and protect against duplicate input, retries, edits and reversals. Never double count internal transfers, portfolio cash, virtual allocations or debt payments.
4. For installments, recognize the full purchase once and outstanding principal once. Apply scheduled expense to its own period. Only settlement changes cash. Release the funded reserve exactly once. Track interest and fees separately.
5. Test independent synthetic cases, including a cross-month partial payment, a hybrid allocation from multiple sources, a repeated event, a reversal and a month boundary. Run scoped tests plus affected screen and database checks. Compare web behavior before sharing code.
6. Report evidence in Indonesian with expected versus observed results, commands, limitations and remaining product decisions. Keep real balances, credentials and production services out of examples and logs.
