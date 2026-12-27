# سيستم الشركة (company/)

One page for every employee, on the same Supabase database as the call center and branches system. New tables and functions are prefixed `sc_`; the `sz_` tables are only read, except the points rules.

- `supabase/010_company.sql`: tables, permissions and all server rules. Run once in the SQL editor (safe to run again). The branches system's admin becomes the owner: code 1, same PIN.
- `supabase/014_company_username.sql`: username and password login (after `012_username_login.sql`); `015_drop_company_code_login.sql` removes the old number + PIN login once the page is live. If 010 is run again, run 014, 015 and 016 again after it.
- `supabase/016_alerts_points_buying.sql`: owner alerts, customer points (rules in `sz_docs` key `points`, written only by the owner here), lapsed customers, expected use per branch. The security role and the gate log were taken off the screens (Dec 27 2026); the server still knows them and nothing stored was deleted.
- `core.js` (sync, attendance and payroll arithmetic, UI kit), `views.js` (staff, tasks, payroll), `views2.js` (stock, suppliers, accounts, sales), `views3.js` (dish cost, waste, stock count, daily summary, staff papers), `views4.js` (alerts, points, lapsed customers, purchase suggestions), `style.css`.
- Live page: `node company-src/build.js URL PUBLISHABLE_KEY` writes `company/index.html`.
- Trial copy: `PGLITE=<pglite dist> MENU=<menu json> node company-src/build.js demo OUT` runs the same SQL inside the page with made-up data (needs `esbuild`).
- Tests: `cd supabase && npm i && node company.test.mjs`.
