// node gen-seed.js [demo]  -> seed.sql (docs + staff). Demo uses the demo PINs; otherwise random 6-digit PINs printed to pins.txt
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + require('path').resolve(__dirname, '../dist/index.html'));
  const s = await p.evaluate(() => seed()); await b.close();
  const demo = process.argv[2] === 'demo';
  const used = new Set(); const pin = () => { let x; do { x = String(100000 + Math.floor(Math.random() * 900000)); } while (used.has(x)); used.add(x); return x; };
  const q = v => "'" + String(v).replace(/'/g, "''") + "'";
  const docs = { settings: { ...s.settings }, branches: s.branches, areas: s.areas, drivers: s.drivers, menu: s.menu, off: {} };
  delete docs.settings.nextNo;
  let sql = '-- seed: shared lists and first staff accounts\n';
  for (const [k, v] of Object.entries(docs)) sql += `insert into public.sz_docs (key, data) values (${q(k)}, ${q(JSON.stringify(v))}::jsonb) on conflict (key) do nothing;\n`;
  const pins = [];
  for (const u of s.users) { const p = demo ? u.pin : pin(); pins.push(`${u.n}\t${u.login}\t${p}`); sql += `insert into public.sz_staff (id, login, name, role, branch, pin_hash) values (${q(u.id)}, ${q(u.login)}, ${q(u.n)}, ${q(u.role)}, ${u.branch ? q(u.branch) : 'null'}, extensions.crypt(${q(p)}, extensions.gen_salt('bf', 8))) on conflict (id) do nothing;\n`; }
  fs.writeFileSync('seed.sql', sql); if (!demo) fs.writeFileSync('pins.txt', pins.join('\n') + '\n');
  console.log('seed.sql', sql.length, demo ? 'demo pins' : 'random pins');
})();
