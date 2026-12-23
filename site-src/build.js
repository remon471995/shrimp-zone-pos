// Builds index.html from the parts in this folder.
// The page can rebuild itself from these same parts (admin "حفظ ونشر"), so compose() and h53() here
// must match the ones in app.js exactly.
// Usage: node build.js [--data-from <published index.html>] [--out <file>]
// Always pass --data-from with the LIVE page when republishing: the owner edits the menu from the page itself.
const fs=require('fs'),path=require('path');
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null;};
const S=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const head=S('head.html'),css=S('style.css'),body=S('body.html');
let app=S('app.js');
if(app.split("/*HEAD*/''").length!==2)throw new Error('HEAD placeholder');
app=app.replace("/*HEAD*/''",()=>JSON.stringify(head));
for(const [n,s] of [['head',head],['css',css],['body',body],['app',app]]){
  if(/<\/script/i.test(s)||s.includes('<!--'))throw new Error('forbidden sequence in '+n);
}
if(/<\/style/i.test(css))throw new Error('</style in css');
let data;
const from=arg('--data-from');
if(from){
  const live=fs.readFileSync(from,'utf8');
  const m=live.match(/<script type="application\/json" id="sz-data">([\s\S]*?)<\/script>/);
  if(!m)throw new Error('no sz-data in '+from);
  data=JSON.parse(m[1]);
  console.log('data from',from,'rev',data.rev,'at',data.at);
}else data=JSON.parse(S('data.json'));
function h53(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}a=Math.imul(a^(a>>>16),2246822507);a^=Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507);b^=Math.imul(a^(a>>>13),3266489909);return (4294967296*(2097151&b)+(a>>>0)).toString(36);}
const jsonFor=d=>JSON.stringify(d).replace(/</g,'\\u003c');
data.tpl=h53(head+'\n'+css+'\n'+body+'\n'+app);
// --web URL KEY: the restaurant's own site (GitHub Pages). Orders go to the call center's database,
// the menu is read from the database at load, and uploaded photos are served as img/u-<id>.webp.
const web=process.argv.indexOf('--web');
if(web>0){
  const url=process.argv[web+1],key=process.argv[web+2];
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url||'')||!/^[\w.-]{20,}$/.test(key||''))throw new Error('--web URL KEY');
  data.cats.forEach(c=>(c.items||[]).forEach(it=>{if(typeof it.img==='string'&&it.img.startsWith('asset:'))it.img='img/u-'+it.img.slice(6)+'.webp';}));
  const cfg=JSON.stringify({url,key});
  const loader="(function(){var W=window.SZ_WEB,el=document.getElementById('sz-data'),done=false;"
   +"function go(){if(done)return;done=true;var s=document.createElement('script');s.textContent=document.getElementById('sz-app').textContent;document.body.appendChild(s);}"
   +"var t=setTimeout(go,3000);"
   +"fetch(W.url+'/rest/v1/rpc/sz_web_menu',{method:'POST',headers:{'Content-Type':'application/json',apikey:W.key,Authorization:'Bearer '+W.key},body:'{}'})"
   +".then(function(r){return r.ok?r.json():null}).then(function(m){if(done||!m||!Array.isArray(m.cats)||!m.cats.length)return;"
   +"var d=JSON.parse(el.textContent),img={};d.cats.forEach(function(c){(c.items||[]).forEach(function(it){if(it.img)img[it.id]=it.img})});"
   +"var E=encodeURIComponent;m.cats.forEach(function(c){(c.items||[]).forEach(function(it){if(it.ph)it.img=W.url+'/rest/v1/rpc/sz_photo?id='+E(it.id)+'&v='+E(it.ph)+'&apikey='+E(W.key);else if(img[it.id])it.img=img[it.id];else delete it.img})});"
   +"if(m.ev&&typeof m.ev==='object'){if(m.ev.ph)m.ev.img=W.url+'/rest/v1/rpc/sz_photo?id=site-ev&v='+E(m.ev.ph)+'&apikey='+E(W.key);d.info=d.info||{};d.info.ev=m.ev}"
   +"if(Array.isArray(m.br)){d.info=d.info||{};d.info.br=m.br.filter(function(b){return b&&b.id&&b.ph}).map(function(b){return {id:String(b.id),img:W.url+'/rest/v1/rpc/sz_photo?id='+E('br-'+b.id)+'&v='+E(b.ph)+'&apikey='+E(W.key)}})}"
   +"d.cats=m.cats;el.textContent=JSON.stringify(d)}).catch(function(){}).then(function(){clearTimeout(t);go()})})();";
  const html='<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n'+head+'<style id="sz-css">'+css+'</style>\n</head>\n<body class="locked">\n<script type="text/html" id="sz-body">'+body+'</script>\n<script type="application/json" id="sz-data">'+jsonFor(data)+'</script>\n<script type="text/plain" id="sz-app">'+app+'</script>\n<script>window.SZ_WEB='+cfg+';'+loader+'</script>\n</body>\n</html>\n';
  const out=arg('--out')||path.join(__dirname,'..','web','index.html');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html);
  console.log('wrote web build',out,Buffer.byteLength(html),'bytes');
  process.exit(0);
}
const html='<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n'+head+'<style id="sz-css">'+css+'</style>\n</head>\n<body class="locked">\n<script type="text/html" id="sz-body">'+body+'</script>\n<script type="application/json" id="sz-data">'+jsonFor(data)+'</script>\n<script id="sz-app">'+app+'</script>\n</body>\n</html>\n';
const out=arg('--out')||path.join(__dirname,'..','index.html');
fs.writeFileSync(out,html);
console.log('wrote',out,Buffer.byteLength(html),'bytes, tpl',data.tpl);
