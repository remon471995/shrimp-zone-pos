const fs = require('fs');
// node build.js            -> dist/index.html (demo, data in the browser)
// node build.js online URL KEY -> dist/online/index.html (talks to Supabase)
const online = process.argv[2] === 'online';
const menu = JSON.parse(fs.readFileSync('/mnt/project-files/shrimp-site/src/data.json', 'utf8'));
const slim = { cats: menu.cats.map(c => ({ id: c.id, n: c.n, vl: c.vl || [], items: c.items.map(i => ({ id: i.id, n: i.n, p: i.p, d: i.d || '', off: i.off || undefined })) })) };
const css = fs.readFileSync('src/style.css', 'utf8'), js = fs.readFileSync('src/app.js', 'utf8');
const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>شرمب زون · الكول سنتر والفروع</title>
<meta name="claude:search" content="نظام نقاط بيع وكول سنتر لمطعم مأكولات بحرية: الكول سنتر يسجل أوردرات التليفون ويبعتها لأقرب فرع، والكاشير يعمل فواتير صالة وتيك أواي، والمشرف يوافق على الخصومات ويشوف التقارير. واجهة عربية داكنة بألوان المرجان والذهبي. شبه برامج الكاشير POS.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style></head><body><div id="app"></div><div id="receipt"></div>
<script type="application/json" id="menu">${JSON.stringify(slim).replace(/</g, '\\u003c')}</script>
${online ? `<script>window.SZ_CONFIG=${JSON.stringify({ url: process.argv[3], key: process.argv[4] })};</script>` : ''}
<script>${js}</script></body></html>`;
const out = online ? 'dist/online' : 'dist'; fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/index.html', html); console.log('built', html.length);
