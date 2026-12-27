// node company-src/build.js URL KEY   -> company/index.html (live page, talks to Supabase)
// node company-src/build.js demo OUT  -> OUT/index.html (trial copy: the same SQL on an in-page Postgres, sample data)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const S = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), root = path.join(__dirname, '..');
const page = (title, search, before) => `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="claude:search" content="${search}">
<meta name="theme-color" content="#071019"><meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${S('style.css')}</style></head><body><div id="app"><p class="empty" style="padding:40px;text-align:center">بيفتح...</p></div>
${before}
<script>${S('core.js')}\n${S('views.js')}\n${S('views2.js')}\n${S('views3.js')}\n${S('views4.js')}</script></body></html>`;
const search = 'سيستم إدارة شركة مطاعم مأكولات بحرية: حضور وانصراف، شيفتات، إجازات، مرتبات، مخزن وموردين، خزنة ومصاريف، مبيعات وأكتر الأصناف مبيعاً، تنبيهات، نقاط عملاء، اقتراح مشتريات، ومهام. واجهة عربية داكنة. شبه برامج HR والمخازن.';
if (process.argv[2] === 'demo') {
  const out = process.argv[3], pg = process.env.PGLITE || path.join(root, 'supabase/node_modules/@electric-sql/pglite/dist');
  const js = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), z = f => zlib.gzipSync(fs.readFileSync(path.join(pg, f)), { level: 9 }).toString('base64'), data = (id, s) => `<script type="text/plain" id="${id}">${s}</script>`, J = s => JSON.stringify(s).replace(/</g, '\\u003c');
  require(process.env.ESBUILD || 'esbuild').buildSync({ stdin: { contents: `export { PGlite } from ${JSON.stringify(path.join(pg, 'index.js'))}`, resolveDir: pg }, bundle: true, minify: true, format: 'iife', globalName: 'PGL', platform: 'browser', target: 'es2022', define: { 'import.meta.url': '"https://localhost/"' }, external: ['fs', 'path', 'url', 'crypto', 'os', 'module', 'node:*', 'ws', 'fs/promises', 'util', 'child_process', 'vm', 'worker_threads'], outfile: '/tmp/pgl.js', logLevel: 'error' });
  const m = JSON.parse(fs.readFileSync(process.env.MENU, 'utf8')), menu = { cats: m.cats.map(c => ({ id: c.id, n: c.n, vl: c.vl || [], items: c.items.map(i => ({ id: i.id, n: i.n, p: i.p })) })) };
  const html = page('سيستم شرمب زون للشركة، نسخة تجربة', search, data('pg-wasm', z('pglite.wasm')) + data('pg-data', z('pglite.data')) + data('pg-init', z('initdb.wasm'))
    + data('sql-base', J(fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8').replace(/create extension[^;]*;/i, ''))) + data('sql-co', J(['010_company', '014_company_username', '015_drop_company_code_login', '016_alerts_points_buying', '017_calc_exempt_bills'].map(f => fs.readFileSync(path.join(root, 'supabase', f + '.sql'), 'utf8')).join('\n'))) + data('menu', J(menu))
    + `<script>${js(fs.readFileSync('/tmp/pgl.js', 'utf8'))}</script><script>${S('demo/seed.js')}\n${S('demo/demo.js')}</script>`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), html); console.log('demo', (html.length / 1048576).toFixed(1) + ' MB');
} else {
  const [url, key] = process.argv.slice(2); if (!/^https?:\/\//.test(url || '') || !key) { console.error('need URL and publishable KEY'); process.exit(1); }
  const html = page('شرمب زون، سيستم الشركة', search, `<script>window.SC_CONFIG=${JSON.stringify({ url, key })};</script>`);
  fs.mkdirSync(path.join(root, 'company'), { recursive: true }); fs.writeFileSync(path.join(root, 'company/index.html'), html); console.log('company', html.length);
}
