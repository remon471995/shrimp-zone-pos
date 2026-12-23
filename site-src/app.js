{
/* The page markup lives in #sz-body and the menu in #sz-data, so the owner's admin panel can rebuild this exact page with new data and publish it. */
document.body.insertAdjacentHTML('afterbegin',document.getElementById('sz-body').textContent);

const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const egp=n=>fmt(n)+' ج.م';
const clamp=v=>v<0?0:v>1?1:v;
const ease=t=>t*t*(3-2*t);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
/* inside the viewer's frame, focus can't be moved in before the visitor has used the page: skip it then */
const mayFocus=()=>document.hasFocus()||!!(navigator.userActivation&&navigator.userActivation.isActive);
const sess={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch(e){}},del(k){try{sessionStorage.removeItem(k)}catch(e){}}};
const body=document.body,site=$('#site'),drawer=$('#drawer'),scrim=$('#scrim'),obar=$('#obar'),live=$('#live');
const sv=(p,w)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w||2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I={phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',bag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
 plus:sv('<path d="M12 5v14M5 12h14"/>',2.4),
 minus:sv('<path d="M5 12h14"/>',2.4),
 trash:sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
 pin:sv('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
 clock:sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
 cam:sv('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
 up:sv('<path d="M12 19V5M6 11l6-6 6 6"/>'),
 down:sv('<path d="M12 5v14M6 13l6 6 6-6"/>'),
 gear:sv('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
 check:sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>',2.4),
 x:sv('<path d="M6 6l12 12M18 6L6 18"/>',2.2),
 search:sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')
};

/* ---------- menu data (prices in EGP, VAT included) ---------- */
const HEAD=/*HEAD*/'';
const DATA=(()=>{try{const d=JSON.parse($('#sz-data').textContent);if(d&&Array.isArray(d.cats))return d}catch(e){}return {v:1,tpl:'',rev:'',at:0,info:{},cats:[]}})();
const INFO=DATA.info||{};
const okImg=s=>typeof s==='string'&&(/^img\/[\w-]+\.(?:jpe?g|png|webp)$/.test(s)||/^https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\/rpc\/sz_photo\?[\w%.=&-]+$/.test(s)||/^asset:[\w-]{8,128}$/.test(s)||(s.length<700000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s)));
const imgUrl=s=>okImg(s)?(s.startsWith('asset:')?'/_blob/'+s.slice(6):s):'';
const digits=s=>String(s??'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776);
const waNum=s=>{let d=digits(s).replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(/^01\d{9}$/.test(d))d='2'+d;return /^\d{10,15}$/.test(d)?d:'';};
const WA=waNum(INFO.wa);

/* what a customer can order from one item: one price, or one per size */
function opts(c,it){
  const ps=(Array.isArray(it.p)?it.p:[]).map((p,v)=>({v,p})).filter(o=>typeof o.p==='number'&&o.p>0);
  const multi=c.vl.length>1&&ps.length>1;
  return (multi?ps:ps.slice(0,1)).map(o=>{const l=(multi||o.v>0)&&c.vl[o.v]?c.vl[o.v]:'';return {id:it.id+':'+o.v,p:o.p,l,name:it.n+(l?` (${l})`:'')};});
}
let CATS=[],ITEMS={},BYID={};
(function indexData(){
  DATA.cats.forEach(c=>{
    const cc={id:String(c.id),n:String(c.n||''),vl:Array.isArray(c.vl)?c.vl.map(String):[],items:[]};
    (Array.isArray(c.items)?c.items:[]).forEach(it=>{
      if(!it||it.off||!it.id||!it.n)return;
      const os=opts(cc,it);if(!os.length)return;
      cc.items.push(it);BYID[it.id]={c:cc,it,os};
      os.forEach(o=>{ITEMS[o.id]={name:o.name,price:o.p};});
    });
    if(cc.items.length)CATS.push(cc);
  });
})();
const cat=id=>CATS.find(c=>c.id===id);

const BR=[
 {n:'فرع شيراتون',id:'sher',s:'شيراتون',a:'مول سكاي لاين، شارع المشير أحمد إسماعيل',r:0,q:'Shrimp Zone Sky Line Mall Sheraton Cairo'},
 {n:'فرع مدينة نصر',id:'nasr',s:'مدينة نصر',a:'19 ش عباس العقاد، أمام الحديقة الدولية',r:0,q:'Shrimp Zone 19 Abbas El Akkad Nasr City'},
 {n:'فرع التجمع',id:'tag',s:'التجمع',a:'مجمع شل أوت، مدخل الرحاب (ميدان الأسود)',r:0,q:'Shrimp Zone Shell Out Rehab New Cairo'},
 {n:'فرع زايد',id:'zayed',s:'الشيخ زايد',a:'شل أوت، محور 26 يوليو، أمام أركان',r:1,q:'Shrimp Zone Shell Out 26 July Axis Sheikh Zayed'},
 {n:'فرع الساحل 1',id:'sahel1',s:'الساحل 1',a:'مارينا 5، أمام فندق روتانا، لسان الوزراء',r:2,q:'Shrimp Zone Marina 5 North Coast'},
 {n:'فرع الساحل 2',id:'sahel2',s:'الساحل 2',a:'أمواج، مول سكاي كورت، بجوار واحة خطاب',r:2,q:'Shrimp Zone Amwaj Sky Court Mall North Coast'}
];
const REG=['القاهرة','الجيزة','الساحل الشمالي'];
const mapUrl=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);

/* ---------- cart state ---------- */
let cart={};
try{cart=JSON.parse(store.get('sz-cart2','{}'))||{}}catch(e){cart={}}
Object.keys(cart).forEach(k=>{if(!ITEMS[k]||!(cart[k]>0))delete cart[k];});
const saveCart=()=>store.set('sz-cart2',JSON.stringify(cart));
const qty=id=>cart[id]||0;
const lines=()=>Object.keys(cart).filter(id=>ITEMS[id]&&cart[id]>0);
const count=()=>lines().reduce((a,id)=>a+cart[id],0);
const total=()=>lines().reduce((a,id)=>a+ITEMS[id].price*cart[id],0);
const nItems=n=>n===1?'صنف واحد':n===2?'صنفين':n<=10?`${n} أصناف`:`${n} صنف`;

function control(id,lbl){
  const it=ITEMS[id];if(!it)return '';
  const q=qty(id),nm=esc(it.name),di=esc(id);
  if(!q)return lbl
    ?`<button class="add lbl" type="button" data-a="add" data-id="${di}" aria-label="${lbl}: ${nm}">${I.plus}<span>${lbl}</span></button>`
    :`<button class="add" type="button" data-a="add" data-id="${di}" aria-label="أضف ${nm} للطلب">${I.plus}</button>`;
  return `<div class="step" role="group" aria-label="الكمية من ${nm}"><button type="button" data-a="inc" data-id="${di}" aria-label="زوّد واحد ${nm}">${I.plus}</button><output>${q}</output><button type="button" data-a="dec" data-id="${di}" aria-label="${q>1?'قلّل واحد':'شيل'} ${nm}">${q>1?I.minus:I.trash}</button></div>`;
}

let introGone=false;
function updateBar(){
  const n=count();
  obar.classList.toggle('on',n>0&&introGone&&!drawer.classList.contains('on'));
  body.classList.toggle('hasbar',n>0&&introGone);
  const mb=$('#mbar');if(mb){mb.classList.toggle('on',introGone&&!drawer.classList.contains('on'));body.classList.toggle('hasmbar',introGone);$('#mcN').textContent=n;$('#mcT').textContent=n?egp(total()):'';}
}
const cartItems=$('#cartItems'),bs=$('#branchSel'),notes=$('#notes'),waBtn=$('#waBtn');
bs.innerHTML=BR.map((b,i)=>`<option value="${i}">${b.n}</option>`).join('');
bs.value=String(Math.min(BR.length-1,Math.max(0,parseInt(store.get('sz-branch','0'),10)||0)));
notes.value=store.get('sz-notes','');
let lnotes={};try{lnotes=JSON.parse(store.get('sz-lnotes','{}'))||{};}catch(e){lnotes={};}
function orderText(){
  let s=`طلب شرمب زون، ${BR[+bs.value].n}\n`+lines().map(id=>`• ${ITEMS[id].name} × ${cart[id]} = ${egp(ITEMS[id].price*cart[id])}${lnotes[id]?` (${lnotes[id]})`:''}`).join('\n')+`\nالإجمالي: ${egp(total())} (شامل الضريبة)`;
  const nt=notes.value.trim();if(nt)s+=`\nملاحظات: ${nt}`;
  return s;
}
const updWa=()=>{if(WA&&count())waBtn.href=`https://wa.me/${WA}?text=${encodeURIComponent(orderText())}`;};
bs.addEventListener('change',()=>{store.set('sz-branch',bs.value);updWa();});
notes.addEventListener('input',()=>{store.set('sz-notes',notes.value);updWa();});
cartItems.addEventListener('input',e=>{const t=e.target;if(!t.dataset||t.dataset.note===undefined)return;const v=t.value.slice(0,100);if(v.trim())lnotes[t.dataset.note]=v;else delete lnotes[t.dataset.note];store.set('sz-lnotes',JSON.stringify(lnotes));updWa();});
function renderCart(){
  const ls=lines(),n=count(),t=total();
  cartItems.innerHTML=ls.length
    ?ls.map(id=>`<div class="line"><div class="ln"><b>${esc(ITEMS[id].name)}</b><small>${egp(ITEMS[id].price)} للواحد</small><input class="lnote" data-note="${esc(id)}" maxlength="100" value="${esc(lnotes[id]||'')}" placeholder="✎ ملاحظة (اختياري)" aria-label="ملاحظة على ${esc(ITEMS[id].name)}"></div><div class="lr"><span class="lt">${egp(ITEMS[id].price*cart[id])}</span><div data-ctl="${esc(id)}"></div></div></div>`).join('')
    :`<div class="empty"><img src="img/logo.png" alt="" width="364" height="162"><p>طلبك لسه فاضي.</p><p class="sm">اختار من المنيو أو الصواني، وهتلاقي طلبك هنا.</p><a class="btn gh" href="#menu" data-close>تصفح المنيو</a></div>`;
  $('#dform').hidden=!n;$('#dfoot').hidden=!n;
  $('#dCount').textContent=n?nItems(n):'';
  $('#tot').textContent=egp(t);
  const c=$('#count');c.textContent=n;c.classList.toggle('on',n>0);
  $('#cartBtn').setAttribute('aria-label',n?`طلبك: ${nItems(n)}، ${egp(t)}`:'طلبك، فاضي');
  $('#obN').textContent=n;$('#obT').textContent=egp(t);
  waBtn.hidden=!WA;updWa();
  updateBar();
}
function refresh(){
  const ae=document.activeElement,box=ae&&ae.closest?ae.closest('[data-ctl]'):null;
  const fid=box?box.dataset.ctl:null,fa=ae&&ae.dataset?ae.dataset.a:null,inD=!!box&&drawer.contains(box);
  renderCart();
  $$('[data-ctl]').forEach(el=>{el.innerHTML=control(el.dataset.ctl,el.dataset.lbl);});
  if(!fid)return;
  const target=inD?$$('[data-ctl]',cartItems).find(el=>el.dataset.ctl===fid):box;
  let el=null;
  if(target&&target.isConnected){const want=!qty(fid)?'add':(fa==='add'?'inc':fa);el=target.querySelector(`[data-a="${want}"]`)||target.querySelector('button');}
  else if(inD)el=cartItems.querySelector('[data-a]')||$('#close');
  if(el)el.focus({preventScroll:true});
}
function bump(){[$('#cartBtn'),obar].forEach(el=>{el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');});}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');
  if(b){
    const id=b.dataset.id,a=b.dataset.a;if(!ITEMS[id])return;
    if(a==='dec'){cart[id]=qty(id)-1;if(cart[id]<=0)delete cart[id];live.textContent=qty(id)?`${ITEMS[id].name}: ${qty(id)}`:`اتشال ${ITEMS[id].name} من الطلب`;}
    else{cart[id]=qty(id)+1;bump();live.textContent=`اتضاف ${ITEMS[id].name}. الإجمالي ${egp(total())}`;}
    saveCart();refresh();return;
  }
  const c=e.target.closest('[data-cat]');if(c)selectTab(c.dataset.cat);
  const z=e.target.closest('[data-zoom]');if(z)openLb(z.dataset.zoom);
  if(e.target.closest('[data-open-cart]'))openCart();
  if(e.target.closest('[data-close]'))closeCart();
});

/* ---------- drawer (modal) ---------- */
let opener=null;
function openCart(){
  if(drawer.classList.contains('on'))return;
  opener=document.activeElement;
  drawer.inert=false;drawer.classList.add('on');scrim.classList.add('on');
  site.inert=true;body.classList.add('noscroll');
  $('#cartBtn').setAttribute('aria-expanded','true');updateBar();
  setTimeout(()=>$('#close').focus({preventScroll:true}),reduce?0:60);
}
function closeCart(){
  if(!drawer.classList.contains('on'))return;
  drawer.classList.remove('on');scrim.classList.remove('on');drawer.inert=true;
  site.inert=false;body.classList.remove('noscroll');
  $('#cartBtn').setAttribute('aria-expanded','false');updateBar();
  if(opener&&opener.isConnected&&!drawer.contains(opener))opener.focus({preventScroll:true});
}
$('#cartBtn').addEventListener('click',openCart);
obar.addEventListener('click',openCart);
$('#mcart').addEventListener('click',openCart);
$('#close').addEventListener('click',closeCart);
scrim.addEventListener('click',closeCart);
const trap=(box,e)=>{
  if(e.key!=='Tab')return;
  const f=$$('a[href],button,select,textarea,input:not([type=file]),[tabindex="0"]',box).filter(el=>!el.disabled&&el.tabIndex>=0&&!el.closest('[inert]')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
  if(!f.length)return;
  const first=f[0],last=f[f.length-1];
  if(e.shiftKey&&(document.activeElement===first||document.activeElement===box)){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
};
drawer.addEventListener('keydown',e=>trap(drawer,e));

const copyBtn=$('#copy'),copyBox=$('#copyBox'),copyLbl=copyBtn.querySelector('span');
copyBtn.addEventListener('click',()=>{
  const t=orderText();
  const ok=()=>{copyBox.hidden=true;copyLbl.textContent='اتنسخ، اتصل وأملي الطلب';live.textContent='تفاصيل الطلب اتنسخت';clearTimeout(copyBtn.t);copyBtn.t=setTimeout(()=>copyLbl.textContent='انسخ تفاصيل الطلب',2800);};
  const fail=()=>{copyBox.value=t;copyBox.hidden=false;copyBox.focus();copyBox.select();copyLbl.textContent='حدّد النص اللي تحت وانسخه';};
  if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(ok,fail);else fail();
});
$('#clear').addEventListener('click',()=>{cart={};saveCart();copyBox.hidden=true;refresh();$('#close').focus();live.textContent='الطلب اتمسح';});

/* ---------- photo viewer ---------- */
const lb=$('#lb'),lbImg=$('#lbImg');let lbOpener=null;
function openLb(id){
  const h=BYID[id],u=h&&imgUrl(h.it.img);if(!u)return;
  lbOpener=document.activeElement;lbImg.src=u;
  $('#lbN').textContent=h.it.n;$('#lbP').textContent=h.os.map(o=>(o.l?o.l+': ':'')+egp(o.p)).join(' · ');
  lb.hidden=false;site.inert=true;body.classList.add('noscroll');$('#lbX').focus({preventScroll:true});
}
function closeLb(){
  if(lb.hidden)return;
  lb.hidden=true;lbImg.removeAttribute('src');site.inert=false;body.classList.remove('noscroll');
  if(lbOpener&&lbOpener.isConnected)lbOpener.focus({preventScroll:true});
}
$('#lbX').addEventListener('click',closeLb);
lb.addEventListener('click',e=>{if(e.target===lb)closeLb();});
lb.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();$('#lbX').focus();}});
/* a photo that fails to load: fall back to the original photo, or drop it from the row */
document.addEventListener('error',e=>{
  const im=e.target;if(!(im instanceof HTMLImageElement))return;
  if(im.dataset.fb){const f=im.dataset.fb;delete im.dataset.fb;im.src=f;return;}
  const b=im.closest('.mph');if(b){const r=b.closest('.mi');if(r)r.classList.remove('hp');b.remove();return;}
  const a=im.closest('.aph');if(a){a.classList.remove('has');im.replaceWith(Object.assign(document.createElement('span'),{className:'ph0',textContent:'الصورة مش متاحة'}));}
},true);

/* ---------- toast ---------- */
const toastEl=$('#toast'),toastA=$('#toastA');let toastT=0,toastFn=null;
function toast(msg,act,fn){
  $('#toastT').textContent=msg;toastA.hidden=!act;toastA.textContent=act||'';toastFn=fn||null;
  toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(hideToast,act?8000:4500);
}
function hideToast(){toastEl.classList.remove('on');toastFn=null;toastA.hidden=true;}
toastA.addEventListener('click',()=>{const f=toastFn;hideToast();if(f)f();});

document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(!lb.hidden){e.preventDefault();closeLb();}
  else if(drawer.classList.contains('on')){e.preventDefault();closeCart();}
  else if(typeof adm!=='undefined'&&adm&&!adm.hidden){e.preventDefault();closeAdmin();}
});

/* ---------- menu ---------- */
const tabs=$('#tabs'),grid=$('#grid'),qIn=$('#q'),qx=$('#qx'),mstat=$('#mstat');
let cur=CATS.length?CATS[0].id:'',query='';
const norm=s=>String(s).toLowerCase().replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ً-ْـ]/g,'').replace(/\s+/g,' ').trim();
function tagsOf(c,s){
  const t=[];
  if(/ديناميت|حار|مكسيكي/.test(s))t.push(['حار',1]);
  if(c==='drinks'||c==='salads')return t;
  if(/كرسبي|مقلي|بترفلاي|فرايز/.test(s))t.push(['مقرمش']);
  if(/مشوي/.test(s))t.push(['مشوي']);
  if(/زبد/.test(s))t.push(['زبدة وثوم']);
  if(/كريم|وايت|ألفريدو/.test(s))t.push(['كريمي']);
  if(/ليمون/.test(s))t.push(['ليمون']);
  if(/استاكوزا|كافيار/.test(s))t.push(['فاخر']);
  if(/اسكندراني/.test(s))t.push(['اسكندراني']);
  return t.slice(0,2);
}
function row(c,it,showCat){
  const os=BYID[it.id].os,desc=it.d||'',multi=os.length>1,ph=imgUrl(it.img);
  const tags=tagsOf(c.id,it.n+' '+desc).map(([a,h])=>`<span class="tg${h?' sp':''}">${a}</span>`).join('');
  const pic=ph?`<button class="mph" type="button" data-zoom="${esc(it.id)}" aria-label="شوف صورة ${esc(it.n)}"><img src="${esc(ph)}" alt="" loading="lazy" decoding="async"><span class="ptag" aria-hidden="true">${multi?'من ':''}${fmt(Math.min(...os.map(o=>o.p)))} <small>ج.م</small></span></button>`:'';
  const info=`<div class="mt">${showCat?`<span class="cat">${esc(c.n)}</span>`:''}<h3>${esc(it.n)}</h3>${desc?`<p>${esc(desc)}</p>`:''}${multi?(tags?`<div class="mm">${tags}</div>`:''):`<div class="mm"><span class="pr">${fmt(os[0].p)} <small>ج.م</small></span>${os[0].l?`<span class="tg">${esc(os[0].l)}</span>`:''}${tags}</div>`}</div>`;
  const cls='mi'+(ph?' hp':'');
  if(!multi)return `<article class="${cls}">${pic}${info}<div class="mc" data-ctl="${esc(os[0].id)}">${control(os[0].id)}</div></article>`;
  return `<article class="${cls}">${pic}${info}<div class="vars">${os.map(o=>`<div class="vr"><span class="vn">${esc(o.l)}</span><span class="pr">${fmt(o.p)} <small>ج.م</small></span><div data-ctl="${esc(o.id)}">${control(o.id)}</div></div>`).join('')}</div></article>`;
}
function renderBest(){
  const sec=$('#best'),seen=new Set(),L=[];
  const push=(id,img)=>{const f=BYID[id];if(!f||seen.has(id)||f.it.off||!img)return;seen.add(id);L.push({f,img});};
  FEAT.forEach(([iid,img])=>{const f=BYID[iid];if(f)push(iid,imgUrl(f.it.img)||img);});
  CATS.forEach(c=>c.items.forEach(it=>{const u=imgUrl(it.img);if(u&&u.includes('/rpc/sz_photo?'))push(it.id,u);}));
  sec.hidden=L.length<3;if(sec.hidden)return;
  const LL=L.slice(0,14),rep=Math.max(1,Math.ceil(1900/(LL.length*268))),one=Array.from({length:rep},()=>LL).flat().map(({f,img})=>`<article class="bc"><div class="bph"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"><span class="ptag">${fmt(f.os[0].p)} <small>ج.م</small></span></div><div class="bbd"><h3>${esc(f.it.n)}</h3><div data-ctl="${esc(f.os[0].id)}" data-lbl="اطلب">${control(f.os[0].id,'اطلب')}</div></div></article>`).join('');
  const tr=$('#bestTrack');tr.innerHTML=`<div class="bset">${one}</div><div class="bset" aria-hidden="true" inert>${one}</div>`;
  tr.style.setProperty('--dur',Math.max(24,LL.length*rep*5)+'s');
}
function renderTabs(){
  tabs.innerHTML=CATS.map((c,i)=>{const on=!query&&c.id===cur;return `<button class="tab" role="tab" type="button" id="tab-${i}" data-c="${esc(c.id)}" aria-controls="grid" aria-selected="${on}" tabindex="${c.id===cur?0:-1}">${esc(c.n)}</button>`;}).join('');
}
const plRes=n=>n===1?'نتيجة واحدة':n===2?'نتيجتين':n<=10?`${n} نتايج`:`${n} نتيجة`;
function renderMenu(){
  if(!CATS.length){grid.innerHTML='<div class="nores"><p>المنيو بيتحدّث دلوقتي. كلّمنا على 15911.</p></div>';mstat.textContent='';return;}
  if(query){
    const q=norm(query),first=[],rest=[];
    CATS.forEach(c=>c.items.forEach(it=>{
      if(norm(it.n).includes(q))first.push(row(c,it,true));
      else if(norm(`${it.d||''} ${c.n}`).includes(q))rest.push(row(c,it,true));
    }));
    const n=first.length+rest.length,html=first.join('')+rest.join('');
    grid.innerHTML=html||`<div class="nores"><p>مفيش نتايج لـ «${esc(query)}».</p><div class="sm">جرّب: ${['جمبري','كابوريا','استاكوزا','ديناميت'].map(w=>`<button type="button" class="tg sug" data-sug="${w}">${w}</button>`).join('')}</div></div>`;
    mstat.textContent=n?`${plRes(n)} لـ «${query}»`:'';
    grid.removeAttribute('aria-labelledby');grid.setAttribute('aria-label','نتايج البحث');
  }else{
    const c=cat(cur)||CATS[0];cur=c.id;grid.innerHTML=c.items.map(it=>row(c,it)).join('');mstat.textContent='';
    grid.removeAttribute('aria-label');grid.setAttribute('aria-labelledby','tab-'+CATS.indexOf(c));
  }
}
function selectTab(id,focus){
  if(!cat(id))return;
  cur=id;query='';qIn.value='';qx.hidden=true;renderTabs();renderMenu();
  const t=$('#tab-'+CATS.findIndex(c=>c.id===id)),tr=t.getBoundingClientRect(),br=tabs.getBoundingClientRect();
  if(tr.left<br.left+8||tr.right>br.right-8)tabs.scrollBy({left:(tr.left+tr.width/2)-(br.left+br.width/2),behavior:reduce?'auto':'smooth'});
  if(focus)t.focus({preventScroll:true});
}
function toListTop(){
  const tb=$('.tbar').getBoundingClientRect(),top=$('#mwrap').getBoundingClientRect().top;
  if(top<tb.bottom-1)scrollBy({top:top-tb.bottom,behavior:reduce?'auto':'smooth'});
}
tabs.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;selectTab(b.dataset.c);toListTop();});
tabs.addEventListener('keydown',e=>{
  const d={ArrowLeft:1,ArrowRight:-1}[e.key];
  if(d===undefined&&e.key!=='Home'&&e.key!=='End')return;
  if(!CATS.length)return;
  e.preventDefault();
  const i=CATS.findIndex(c=>c.id===cur),j=e.key==='Home'?0:e.key==='End'?CATS.length-1:(i+d+CATS.length)%CATS.length;
  selectTab(CATS[j].id,true);
});
let qT=0;
const runSearch=()=>{query=qIn.value.trim();renderTabs();renderMenu();};
qIn.addEventListener('input',()=>{qx.hidden=!qIn.value;clearTimeout(qT);qT=setTimeout(runSearch,140);});
qIn.addEventListener('keydown',e=>{if(e.key==='Escape'&&qIn.value){e.preventDefault();qIn.value='';qx.hidden=true;runSearch();}});
qx.addEventListener('click',()=>{qIn.value='';qx.hidden=true;runSearch();qIn.focus();});
grid.addEventListener('click',e=>{const s=e.target.closest('[data-sug]');if(s){qIn.value=s.dataset.sug;qx.hidden=false;runSearch();}});

/* ---------- parts of the page that come from the menu data ---------- */
const HERO='trays:8';
const FEAT=[['trays:0','img/p1.jpg','صينية بحري فيها فيليه كرسبي وجمبري وبلح بحر','center'],['trays:8','img/tray-top.jpg','صينية بحري متصورة من فوق فيها استاكوزا وجمبري وكابوريا','center 68%'],['trays:12','img/tray-red.jpg','صينية بحري كبيرة فيها استاكوزا على ترابيزة حمرا','center 66%']];
const SAUCES=[['salads:9','#F3EEDF'],['salads:14','#DCE8CF'],['salads:16','#F0743F'],['salads:18','#E9DDA6'],['salads:19','#F4B54A'],['salads:17','#6E2C17']];
(function renderFromData(){
  const all=CATS.reduce((a,c)=>a+c.items.length,0),tr=cat('trays');
  $('#fItems').textContent=all>=100?'100+':String(all);
  $('#fTraysLi').hidden=!tr;$('#trAll').hidden=!tr;
  if(tr){
    const s=tr.items.map(it=>({n:it.n,p:BYID[it.id].os[0].p})).sort((a,b)=>a.p-b.p);
    $('#fTrays').textContent=tr.items.length;$('#trN').textContent=tr.items.length;
    $('#trLead').textContent=(s.length>1?`من ${s[0].n} بـ ${egp(s[0].p)} لحد ${s[s.length-1].n} بـ ${egp(s[s.length-1].p)}. `:'')+'كل الصواني بالأرز، والأسعار شاملة الضريبة.';
  }
  const h=BYID[HERO],hc=$('#hcC');
  if(h){$('#hcN').textContent=h.it.n;$('#hcP').textContent=egp(h.os[0].p);hc.dataset.ctl=h.os[0].id;}
  else{$('#hcN').textContent='الصواني كلها في المنيو';$('#hcP').textContent='';hc.removeAttribute('data-ctl');hc.hidden=true;}
  renderBest();
  $('#trayGrid').innerHTML=FEAT.map(([iid,img,alt,op])=>{
    const f=BYID[iid];if(!f)return '';
    const it=f.it,o=f.os[0],own=imgUrl(it.img),parts=(it.d||'').split('+').map(x=>x.trim()).filter(Boolean),shown=parts.slice(0,5),more=parts.length-shown.length;
    return `<article class="tc"><div class="ph"><img src="${esc(own||img)}"${own?` data-fb="${img}"`:''} alt="${esc(own?it.n:alt)}" loading="lazy" style="--op:${own?'center':op}"></div><div class="bd"><div class="hd"><h3>${esc(it.n)}</h3><span class="pr">${fmt(o.p)} <small>ج.م</small></span></div>${shown.length?`<ul class="chips" aria-label="مكونات ${esc(it.n)}">${shown.map(p=>`<li>${esc(p)}</li>`).join('')}${more>0?`<li class="more">و${more} كمان</li>`:''}</ul>`:''}<div class="ft" data-ctl="${esc(o.id)}" data-lbl="أضف للطلب"></div></div></article>`;
  }).join('');
  $('#sgrid').innerHTML=SAUCES.map(([iid,col])=>{const f=BYID[iid];if(!f)return '';return `<article class="sc"><span class="sw" style="--c:${col}" aria-hidden="true"></span><h3>${esc(f.it.n)}</h3><div class="row"><span class="pr">${fmt(f.os[0].p)} <small>ج.م</small></span><div data-ctl="${esc(f.os[0].id)}"></div></div></article>`;}).join('');
  const hrs=$('#hrs');hrs.hidden=!INFO.hours;if(INFO.hours)hrs.innerHTML=I.clock+`<span>مواعيد العمل: ${esc(INFO.hours)}</span>`;
  const wc=$('#waCall');wc.hidden=!WA;if(WA)wc.href='https://wa.me/'+WA;
  const EV=INFO.ev&&typeof INFO.ev==='object'?INFO.ev:null;
  const ev=EV?EV.on!==false&&!!EV.title:INFO.event!==false;$('#promo').hidden=!ev;$('#event').hidden=!ev;
  if(EV&&ev){
    // the special band as set in the system's settings (offer, event, ...)
    const S_=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'',okL=u=>/^(tel:\+?[\d-]{3,20}|https:\/\/[^\s"'<>]{4,300}|#[a-z]{2,20})$/.test(u),sec=$('#event');
    const bar=S_(EV.bar,140)||S_(EV.title,140);$('#promo .pl-l').textContent=bar;$('#promo .pl-s').textContent=bar;
    const k=$('.kick',sec);k.textContent=S_(EV.kick,120);k.hidden=!k.textContent;
    $('#evTitle').textContent=S_(EV.title,120);
    const ch=$$('.evchips li',sec);[EV.c1,EV.c2].forEach((v,i)=>{const t=S_(v,120),li=ch[i];if(!li)return;li.hidden=!t;const sv=li.querySelector('svg');li.textContent='';if(sv)li.appendChild(sv);li.append(t);});
    $('.evchips',sec).hidden=!ch.some(li=>!li.hidden);
    const pp=$('.sh p',sec);pp.textContent=S_(EV.text,400);pp.hidden=!pp.textContent;
    const bs=$$('.cta a',sec);[[EV.b1t,EV.b1u],[EV.b2t,EV.b2u]].forEach(([t,u],i)=>{const a=bs[i];if(!a)return;t=S_(t,40);u=S_(u,300);const ok=t&&okL(u);a.hidden=!ok;if(!ok)return;a.textContent=t;a.href=u;if(u.startsWith('https:')){a.target='_blank';a.rel='noopener';}else{a.target='';a.rel='';}});
    const im=$('img',sec);if(EV.img&&okImg(EV.img)){im.src=imgUrl(EV.img);sec.classList.add('evown');}im.alt=S_(EV.title,120);
  }
})();

/* ---------- branches ---------- */
const BRPH={};(Array.isArray(INFO.br)?INFO.br:[]).forEach(x=>{if(x&&typeof x.id==='string'&&okImg(x.img))BRPH[x.id]=imgUrl(x.img);});
$('#regions').innerHTML=REG.map((r,ri)=>`<div class="region"><h3>${r}</h3><ul class="bcards">${BR.filter(b=>b.r===ri).map(b=>`<li class="bk${BRPH[b.id]?' hasph':''}">${BRPH[b.id]?`<img class="bimg" src="${esc(BRPH[b.id])}" alt="فرع ${b.s}" loading="lazy" decoding="async">`:`<span class="bpin" aria-hidden="true">${I.pin}</span>`}<b>${b.s}</b><span class="ba">${b.a}</span><div class="bact"><a class="dir" href="${mapUrl(b.q)}" target="_blank" rel="noopener">${I.pin}<span>اتجاهات</span><span class="vh"> لفرع ${b.s}</span></a><a class="dir call" href="tel:15911">${I.phone}<span>اتصل</span><span class="vh"> واطلب من فرع ${b.s}</span></a></div></li>`).join('')}</ul></div>`).join('');
$('#yr').textContent=new Date().getFullYear();

/* ================= HERO: the tray builds itself ================= */
const PIECES=[{"s":1,"f":"w0.webp","l":0.0,"t":36.71,"w":45.0,"h":38.57,"dx":-0.991,"dy":0.131},{"s":1,"f":"w1.webp","l":1.43,"t":6.43,"w":39.29,"h":40.86,"dx":-0.793,"dy":-0.609},{"s":1,"f":"w2.webp","l":60.0,"t":17.57,"w":38.57,"h":30.0,"dx":0.887,"dy":-0.462},{"s":1,"f":"w3.webp","l":56.86,"t":36.71,"w":43.14,"h":22.29,"dx":0.999,"dy":-0.044},{"s":2,"f":"w4.webp","l":24.71,"t":0.29,"w":22.86,"h":33.43,"dx":-0.326,"dy":-0.946},{"s":2,"f":"w5.webp","l":42.71,"t":0.0,"w":20.57,"h":31.29,"dx":0.061,"dy":-0.998},{"s":2,"f":"w6.webp","l":54.71,"t":1.43,"w":22.14,"h":33.71,"dx":0.399,"dy":-0.917},{"s":2,"f":"w7.webp","l":59.14,"t":7.43,"w":29.43,"h":33.29,"dx":0.656,"dy":-0.755},{"s":3,"f":"w8.webp","l":54.0,"t":50.86,"w":45.43,"h":28.14,"dx":0.924,"dy":0.383},{"s":3,"f":"w9.webp","l":51.71,"t":52.57,"w":39.43,"h":41.0,"dx":0.676,"dy":0.737},{"s":3,"f":"w10.webp","l":50.29,"t":53.29,"w":25.0,"h":46.29,"dx":0.342,"dy":0.94},{"s":3,"f":"w11.webp","l":41.0,"t":53.57,"w":18.0,"h":46.43,"dx":0.0,"dy":1.0},{"s":4,"f":"w12.webp","l":21.0,"t":53.43,"w":28.71,"h":46.0,"dx":-0.383,"dy":0.924},{"s":4,"f":"w13.webp","l":6.43,"t":52.71,"w":41.29,"h":38.57,"dx":-0.737,"dy":0.676},{"s":5,"f":"bowl.webp","l":36.71,"t":29.14,"w":25.29,"h":25.29,"dx":0,"dy":-1}];
const viz=$('#viz'),dish=$('#dish');
$('#pieces').innerHTML=PIECES.map(q=>`<img class="pc" src="img/${q.f}" alt="" draggable="false" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;height:${q.h}%">`).join('');
const pcs=$$('.pc').map((el,i)=>{const q=PIECES[i];return {el,s:q.s,dx:q.dx,dy:q.dy,k:PIECES.slice(0,i).filter(o=>o.s===q.s).length};});
const layers=$$('.dl'),tagEls=$$('.tag'),segs=$$('.segs i');
const N=5,END=5.5,STEP=1150,DELAY=400;
/* hero fx: electricity, sparks and flashes as each part of the tray lands (like the intro, bigger) */
const sqEl=$('.sq',viz),hfx=document.createElement('canvas');hfx.className='vfx';hfx.setAttribute('aria-hidden','true');sqEl.appendChild(hfx);
const hc=hfx.getContext('2d');let HS=[],HA=[],HF=[],HR=[],hRaf=0,HW=0,HH=0;
function hSize(){const d=Math.min(devicePixelRatio||1,2);HW=hfx.clientWidth;HH=hfx.clientHeight;hfx.width=HW*d;hfx.height=HH*d;hc.setTransform(d,0,0,d,0,0);}
// point inside the dish (percent of #dish) -> canvas px; the canvas is the .sq box grown by 40% on each side
function hPt(px,py){const sq=sqEl.offsetWidth,o=sq*.4,dI=sq*.09,dW=sq*.82;return {x:o+dI+dW*px/100,y:o+dI+dW*py/100,s:sq};}
function hBolt(x1,y1,x2,y2,w,a,c){const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;hc.beginPath();hc.moveTo(x1,y1);
  for(let i=1;i<10;i++){const t=i/10,j=(Math.random()-.5)*L*.2;hc.lineTo(x1+dx*t+nx*j,y1+dy*t+ny*j);}hc.lineTo(x2,y2);
  hc.strokeStyle=`rgba(${c||'120,220,255'},${a})`;hc.lineWidth=w*2.8;hc.shadowColor=`rgba(${c||'90,200,255'},.95)`;hc.shadowBlur=16;hc.stroke();hc.shadowBlur=0;hc.strokeStyle=`rgba(255,255,255,${a})`;hc.lineWidth=w;hc.stroke();}
function hBoom(x,y,n,f){for(let i=0;i<n;i++){const a=Math.random()*6.2832,v=(f||1)*(1.5+Math.random()*5);HS.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.2,l:1,c:Math.random()<.6?'255,205,100':'255,110,50'});}}
function hEmit(kind,q){
  if(reduce)return;if(!HW)hSize();
  const now=performance.now();
  if(kind==='land'){const c=hPt(q.l+q.w/2,q.t+q.h/2);hBoom(c.x,c.y,18);HF.push({x:c.x,y:c.y,r:c.s*.22,b:now,life:320,c:'200,240,255'});
    const m=hPt(50,50);for(let i=0;i<2;i++){const a=Math.random()*6.2832;HA.push({x1:c.x,y1:c.y,x2:c.x+Math.cos(a)*c.s*.18,y2:c.y+Math.sin(a)*c.s*.18,b:now,life:200});}
    HA.push({x1:c.x,y1:c.y,x2:m.x+(c.x-m.x)*.3,y2:m.y+(c.y-m.y)*.3,b:now,life:180});}
  if(kind==='stage'){const m=hPt(50,50);HR.push({x:m.x,y:m.y,r0:m.s*.42,r1:m.s*.5,b:now,life:700,c:'120,220,255',elec:true});}
  if(kind==='done'){const m=hPt(50,50);hBoom(m.x,m.y,130,1.7);HF.push({x:m.x,y:m.y,r:m.s*.95,b:now,life:950,c:'255,200,110'});
    HR.push({x:m.x,y:m.y,r0:m.s*.4,r1:m.s*1.05,b:now,life:900,c:'255,190,90'});HR.push({x:m.x,y:m.y,r0:m.s*.35,r1:m.s*.8,b:now+150,life:800,c:'120,220,255',elec:true});
    for(let i=0;i<6;i++){const a=i/6*6.2832+Math.random()*.4;HA.push({x1:m.x+Math.cos(a)*m.s*.12,y1:m.y+Math.sin(a)*m.s*.12,x2:m.x+Math.cos(a)*m.s*.55,y2:m.y+Math.sin(a)*m.s*.55,b:now,life:320});}
    dish.classList.remove('lock');void dish.offsetWidth;dish.classList.add('lock');}
  if(!hRaf)hRaf=requestAnimationFrame(hFrame);
}
function hFrame(now){
  hc.clearRect(0,0,HW,HH);hc.globalCompositeOperation='lighter';
  HF=HF.filter(f=>now-f.b<f.life);for(const f of HF){const p=(now-f.b)/f.life,a=Math.sin(Math.min(1,p*1.6)*Math.PI)*.9,g=hc.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.3,`rgba(${f.c},${a*.6})`);g.addColorStop(1,`rgba(${f.c},0)`);hc.fillStyle=g;hc.fillRect(f.x-f.r,f.y-f.r,2*f.r,2*f.r);}
  HR=HR.filter(r=>now-r.b<r.life);for(const r of HR){if(now<r.b)continue;const p=(now-r.b)/r.life,rad=r.r0+(r.r1-r.r0)*(1-Math.pow(1-p,3)),a=1-p;
    hc.beginPath();hc.arc(r.x,r.y,rad,0,6.2832);hc.strokeStyle=`rgba(${r.c},${a*.8})`;hc.lineWidth=1+3*a;hc.stroke();
    if(r.elec)for(let i=0;i<4;i++){const a0=Math.random()*6.2832,a1=a0+.35+Math.random()*.5;hBolt(r.x+Math.cos(a0)*rad,r.y+Math.sin(a0)*rad,r.x+Math.cos(a1)*rad,r.y+Math.sin(a1)*rad,1.3,a);}}
  HA=HA.filter(x=>now-x.b<x.life);for(const x of HA)hBolt(x.x1,x.y1,x.x2,x.y2,1.5,1-(now-x.b)/x.life);
  for(const k of HS){k.x+=k.vx;k.y+=k.vy;k.vy+=.16;k.vx*=.97;k.l-=.02;if(k.l<=0)continue;hc.strokeStyle=`rgba(${k.c},${k.l})`;hc.lineWidth=1.8;hc.beginPath();hc.moveTo(k.x,k.y);hc.lineTo(k.x-k.vx*2.4,k.y-k.vy*2.4);hc.stroke();}
  HS=HS.filter(k=>k.l>0);hc.globalCompositeOperation='source-over';
  if(HS.length||HA.length||HF.length||HR.length)hRaf=requestAnimationFrame(hFrame);else{hc.clearRect(0,0,HW,HH);hRaf=0;}
}
addEventListener('resize',()=>{HW=0;});
let hStage=-1;
let P=0,t0=0,rafS=0,started=false,lastTag=-2,refocus=false;
function draw(){
  const p=P,D=dish.offsetWidth*.95;
  layers.forEach((l,i)=>{const w=ease(clamp((p-i-.05)/.6));l.style.transform=`translate3d(0,${((1-w)*104).toFixed(2)}%,0)`;});
  for(const it of pcs){
    const fx=clamp((p-(it.s-1)-.15)/.7),e=ease(clamp(fx*1.5-it.k*.15)),u=1-e;
    it.el.style.transform=it.s===N
      ?`translate3d(0,${(-u*D*1.1).toFixed(1)}px,0) scale(${(1+u*.45).toFixed(3)})`
      :`translate3d(${(it.dx*u*D).toFixed(1)}px,${(it.dy*u*D).toFixed(1)}px,0) rotate(${(it.dx*u*28).toFixed(1)}deg) scale(${(1+u*.18).toFixed(3)})`;
    it.el.style.opacity=e>.01?Math.min(1,e*2.4).toFixed(2):'0';
    it.el.style.filter=u>.03&&e>.01?`brightness(${(1+u*1.5).toFixed(2)}) drop-shadow(0 0 ${(u*16).toFixed(1)}px rgba(120,220,255,.95))`:'';
    if(e>=.985&&!it.landed){it.landed=true;hEmit('land',PIECES[pcs.indexOf(it)]);}else if(e<.5)it.landed=false;
  }
  segs.forEach((s,i)=>s.style.setProperty('--f',clamp(p-i).toFixed(3)));
  let tg=-1;for(let s=1;s<=N;s++)if(p>=s-1+.62&&p<(s<N?s+.25:END-.02))tg=s;
  if(tg!==lastTag){lastTag=tg;tagEls.forEach(el=>el.classList.toggle('on',+el.dataset.s===tg));}
  const st=p>0?Math.floor(p):-1;if(st!==hStage){if(st>hStage&&st<N&&p>0)hEmit('stage');hStage=st;}
  const done=p>=END-.001;
  if(done!==viz.classList.contains('done')){viz.classList.toggle('done',done);if(done&&started&&!reduce)hEmit('done');if(done&&refocus){refocus=false;$('#again').focus({preventScroll:true});}}
}
function tick(now){
  P=Math.min(END,Math.max(0,now-t0-DELAY)/STEP);
  draw();
  if(P<END)rafS=requestAnimationFrame(tick);
}
function play(){
  cancelAnimationFrame(rafS);P=0;
  if(reduce){P=END;draw();return;}
  t0=performance.now();draw();rafS=requestAnimationFrame(tick);
}
function tryStart(){
  if(started||!introGone)return;
  const r=viz.getBoundingClientRect();
  if(r.top<innerHeight*.8&&r.bottom>innerHeight*.2){started=true;removeEventListener('scroll',tryStart);play();}
}
new IntersectionObserver(tryStart,{threshold:[0,.2,.4,.6]}).observe(viz);
addEventListener('scroll',tryStart,{passive:true});
$('#again').addEventListener('click',()=>{refocus=true;started=true;play();});
addEventListener('resize',()=>draw());
if(reduce){started=true;P=END;}
draw();

/* ---------- sections fade in gently the first time they come on screen ---------- */
if(!reduce&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{rootMargin:'0px 0px -12% 0px'});
  $$('#site .sec').forEach(s=>{const r=s.getBoundingClientRect();if(r.top>innerHeight*.9){s.classList.add('rv');io.observe(s);}});
}
/* ================= INTRO ================= */
const intro=$('#intro'),cv=$('#sea'),ctx=cv.getContext('2d'),emb=$('#emblem');
let W=0,H=0,bubbles=[],ripples=[],raf=0,mx=.5,my=.5,running=false,leaving=false;
function size(){const dpr=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
function seed(){bubbles=Array.from({length:Math.round(Math.min(70,W/18))},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*2.4+.6,v:Math.random()*.5+.15,p:Math.random()*6.28}));}
function ripple(x,y,c){ripples.push({x,y,r:4,a:.7,c:c||'255,179,71'});if(ripples.length>40)ripples.shift();}
function frame(t){
  ctx.clearRect(0,0,W,H);
  const g=ctx.createRadialGradient(.5*W,.4*H,0,.5*W,.4*H,Math.max(W,H)*.5);
  g.addColorStop(0,'rgba(255,90,42,.10)');g.addColorStop(1,'rgba(7,16,25,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  for(const b of bubbles){b.y-=b.v;b.x+=Math.sin(t/900+b.p)*.25;if(b.y<-10){b.y=H+10;b.x=Math.random()*W;}
    ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,6.283);ctx.fillStyle='rgba(244,247,249,.35)';ctx.fill();}
  ripples=ripples.filter(r=>r.a>.01);
  for(const r of ripples){r.r+=2.2;r.a*=.955;ctx.beginPath();ctx.ellipse(r.x,r.y,r.r,r.r*.45,0,0,6.283);ctx.strokeStyle=`rgba(${r.c},${r.a})`;ctx.lineWidth=1.6;ctx.stroke();}
  if(running)raf=requestAnimationFrame(frame);
}
/* ---------- intro build: the tray assembles piece by piece with sparks and electricity, then the logo lands ---------- */
const stage=$('.stage',intro),trayImg=$('.trayimg',emb),flt=$('.float',emb);
let asmT=[],asmRaf=0,asmOn=false;
const fx=document.createElement('canvas');fx.className='asmfx';fx.setAttribute('aria-hidden','true');intro.appendChild(fx);
const fc=fx.getContext('2d');
function asmClean(){
  asmT.forEach(clearTimeout);asmT=[];cancelAnimationFrame(asmRaf);asmOn=false;
  $$('.asm',emb).forEach(x=>x.remove());trayImg.style.opacity='';trayImg.style.animation='';
  stage.classList.remove('build');stage.classList.add('built');fc.clearRect(0,0,fx.width,fx.height);fx.hidden=true;
}
function assemble(){
  asmClean();
  if(reduce)return;
  const src=trayImg.currentSrc||trayImg.src;
  stage.classList.remove('built');stage.classList.add('build');
  trayImg.style.opacity='0';trayImg.style.animation='none';
  const go=()=>{if(!stage.classList.contains('build'))return;runAsm(src);};
  const ok=trayImg.complete&&trayImg.naturalWidth;
  if(ok)go();else{trayImg.addEventListener('load',go,{once:true});asmT.push(setTimeout(()=>{if(!trayImg.naturalWidth)asmClean();},2500));}
}
function runAsm(src){
  asmOn=true;fx.hidden=false;
  const dpr=Math.min(devicePixelRatio||1,2),FW=intro.clientWidth,FH=intro.clientHeight;
  fx.width=FW*dpr;fx.height=FH*dpr;fc.setTransform(dpr,0,0,dpr,0,0);
  const N=12,box=document.createElement('div');box.className='asm';flt.appendChild(box);
  const pieces=[],sparks=[],arcs=[],puffs=[],T0=performance.now();
  const ctr=()=>{const r=emb.getBoundingClientRect(),i=intro.getBoundingClientRect();return {x:r.left-i.left+r.width/2,y:r.top-i.top+r.height/2,s:r.width};};
  // outer ring: N wedges; then the center disc lands last
  for(let k=0;k<=N;k++){
    const el=document.createElement('span');el.className='pc';el.style.backgroundImage=`url("${src}")`;
    let mid;
    if(k<N){
      const a0=k/N*6.2832,a1=(k+1)/N*6.2832,pts=['50% 50%'];
      for(let j=0;j<=4;j++){const a=a0+(a1-a0)*j/4;pts.push(`${(50+75*Math.cos(a)).toFixed(2)}% ${(50+75*Math.sin(a)).toFixed(2)}%`);}
      el.style.clipPath=`polygon(${pts.join(',')})`;mid=(a0+a1)/2;
    }else{el.style.clipPath='circle(31% at 50% 50%)';mid=null;}
    box.appendChild(el);
    const at=k<N?600+k*105+Math.random()*60:1950,dur=k<N?520:420;
    const ang=mid===null?-1.5708:mid+(Math.random()-.5)*.6,dist=k<N?(1.3+Math.random()*.9):1.6;
    const s=ctr().s;
    el.animate([
      {transform:`translate(${Math.cos(ang)*dist*s}px,${(Math.sin(ang)*dist-(k<N?.25:0))*s}px) rotate(${(Math.random()-.5)*260}deg) scale(${k<N?.7:1.4})`,opacity:0,filter:'brightness(2.4) saturate(.4)'},
      {opacity:1,offset:.35},
      {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1,filter:'brightness(1) saturate(1)'}
    ],{duration:dur,delay:at,easing:'cubic-bezier(.2,.8,.25,1.08)',fill:'both'});
    pieces.push({at:at+dur,mid,done:false});
  }
  const boom=(x,y,n,hot)=>{for(let i=0;i<n;i++){const a=Math.random()*6.2832,v=(hot?3.5:2)+Math.random()*(hot?7:4);sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(hot?2:1),l:1,c:Math.random()<.55?'255,200,90':'255,110,50'});}};
  const arc=(x1,y1,x2,y2,life)=>arcs.push({x1,y1,x2,y2,b:performance.now(),life});
  const bolt=(x1,y1,x2,y2,w,a)=>{const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,n=9;fc.beginPath();fc.moveTo(x1,y1);
    for(let i=1;i<n;i++){const t=i/n,j=(Math.random()-.5)*L*.22;fc.lineTo(x1+dx*t+nx*j,y1+dy*t+ny*j);}fc.lineTo(x2,y2);
    fc.strokeStyle=`rgba(120,220,255,${a})`;fc.lineWidth=w*2.6;fc.shadowColor='rgba(90,200,255,.9)';fc.shadowBlur=14;fc.stroke();fc.strokeStyle=`rgba(235,250,255,${a})`;fc.lineWidth=w;fc.shadowBlur=0;fc.stroke();};
  asmT.push(setTimeout(()=>{if(!asmOn)return;$$('.asm',emb).forEach(x=>x.remove());trayImg.style.opacity='';trayImg.style.animation='';const c=ctr();boom(c.x,c.y,70,true);
    for(let i=0;i<16;i++)puffs.push({x:c.x+(Math.random()-.5)*c.s*.9,y:c.y+c.s*(.28+Math.random()*.2),r:c.s*(.08+Math.random()*.08),vx:(Math.random()-.5)*2.4,vy:-(.6+Math.random()*1.4),a:.55,d:Math.random()*300});
    stage.classList.remove('build');stage.classList.add('built');},2400));
  const frame=now=>{
    const t=now-T0,c=ctr(),s=c.s;fc.clearRect(0,0,FW,FH);fc.globalCompositeOperation='lighter';
    // 1. the flash point, then a white flash when it all locks
    const fl=(tt,len,rad,col)=>{if(tt<0||tt>len)return;const p=tt/len,a=Math.sin(p*Math.PI),g=fc.createRadialGradient(c.x,c.y,0,c.x,c.y,rad*(.4+p));g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.25,`rgba(${col},${a*.7})`);g.addColorStop(1,`rgba(${col},0)`);fc.fillStyle=g;fc.fillRect(0,0,FW,FH);};
    fl(t,420,s*.5,'140,220,255');fl(t-2350,380,s*1.3,'255,190,90');
    // 2. electric ring on the ground under the tray
    if(t>120&&t<1500){const a=t<1200?1:1-(t-1200)/300,gy=c.y+s*.46,rx=s*.62,ry=s*.13;
      fc.beginPath();fc.ellipse(c.x,gy,rx,ry,0,0,6.2832);fc.strokeStyle=`rgba(120,220,255,${.35*a})`;fc.lineWidth=2;fc.stroke();
      for(let i=0;i<5;i++){const a0=Math.random()*6.2832,a1=a0+.5+Math.random()*.7;bolt(c.x+Math.cos(a0)*rx,gy+Math.sin(a0)*ry,c.x+Math.cos(a1)*rx,gy+Math.sin(a1)*ry,1.4,a*.9);}}
    // 3. the energy burst
    if(t>300&&t<1250){const p=(t-300)/950,a=Math.sin(p*Math.PI);
      const g=fc.createRadialGradient(c.x,c.y,0,c.x,c.y,s*.75);g.addColorStop(0,`rgba(170,235,255,${a*.6})`);g.addColorStop(.6,`rgba(60,170,255,${a*.25})`);g.addColorStop(1,'rgba(60,170,255,0)');fc.fillStyle=g;fc.fillRect(c.x-s,c.y-s,2*s,2*s);
      fc.lineWidth=1.3;for(let i=0;i<34;i++){const an=Math.random()*6.2832,r0=s*(.05+Math.random()*.2),r1=r0+s*(.15+Math.random()*.45)*a;fc.strokeStyle=`rgba(200,245,255,${a*.8})`;fc.beginPath();fc.moveTo(c.x+Math.cos(an)*r0,c.y+Math.sin(an)*r0);fc.lineTo(c.x+Math.cos(an)*r1,c.y+Math.sin(an)*r1);fc.stroke();}}
    // 4. each piece that lands: sparks and a short bolt
    for(const p of pieces)if(!p.done&&t>=p.at){p.done=true;
      if(p.mid===null){boom(c.x,c.y,40,true);for(let i=0;i<4;i++){const an=Math.random()*6.2832;arc(c.x,c.y,c.x+Math.cos(an)*s*.5,c.y+Math.sin(an)*s*.5,220);}}
      else{const x=c.x+Math.cos(p.mid)*s*.46,y=c.y+Math.sin(p.mid)*s*.46;boom(x,y,16,false);const an=p.mid+(Math.random()-.5)*1.4;arc(x,y,c.x+Math.cos(an)*s*.22,c.y+Math.sin(an)*s*.22,170);}}
    arcs.splice(0,arcs.length,...arcs.filter(a=>now-a.b<a.life));for(const a of arcs)bolt(a.x1,a.y1,a.x2,a.y2,1.6,1-(now-a.b)/a.life);
    // 5. lock ring
    if(t>2350&&t<3100){const p=(t-2350)/750;fc.beginPath();fc.ellipse(c.x,c.y,s*(.5+p*.9),s*(.5+p*.9),0,0,6.2832);fc.strokeStyle=`rgba(255,190,90,${(1-p)*.8})`;fc.lineWidth=3*(1-p)+1;fc.stroke();}
    for(const k of sparks){k.x+=k.vx;k.y+=k.vy;k.vy+=.18;k.vx*=.97;k.l-=.022;if(k.l<=0)continue;fc.strokeStyle=`rgba(${k.c},${k.l})`;fc.lineWidth=1.8;fc.beginPath();fc.moveTo(k.x,k.y);fc.lineTo(k.x-k.vx*2.2,k.y-k.vy*2.2);fc.stroke();}
    for(let i=sparks.length-1;i>=0;i--)if(sparks[i].l<=0)sparks.splice(i,1);
    // 6. steam and dust after it locks
    fc.globalCompositeOperation='source-over';
    for(const f of puffs){if(f.d>0){f.d-=16;continue;}f.x+=f.vx;f.y+=f.vy;f.r*=1.012;f.a*=.975;const g=fc.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r);g.addColorStop(0,`rgba(244,247,249,${f.a*.5})`);g.addColorStop(1,'rgba(244,247,249,0)');fc.fillStyle=g;fc.fillRect(f.x-f.r,f.y-f.r,2*f.r,2*f.r);}
    if(t<5200&&asmOn)asmRaf=requestAnimationFrame(frame);else{fc.clearRect(0,0,FW,FH);fx.hidden=true;asmOn=false;}
  };
  asmRaf=requestAnimationFrame(frame);
}

function startIntro(){
  intro.classList.remove('gone','out');body.classList.add('locked');leaving=false;introGone=false;site.inert=true;updateBar();
  size();seed();running=!reduce;if(running)raf=requestAnimationFrame(frame);else frame(0);
  assemble();
  setTimeout(()=>{if(!introGone&&mayFocus())intro.focus({preventScroll:true});},60);
}
function finish(target){
  asmClean();
  running=false;cancelAnimationFrame(raf);intro.classList.add('gone');body.classList.remove('locked');
  site.inert=false;introGone=true;store.set('sz-visited','1');updateBar();
  site.style.transition='none';void site.offsetWidth;site.style.transition='';
  const sec=target&&document.getElementById(target);
  if(sec){sec.scrollIntoView({behavior:reduce?'auto':'smooth'});if(mayFocus())$('#mTitle').focus({preventScroll:true});}
  else if(mayFocus())$('#hTitle').focus({preventScroll:true});
  tryStart();
}
function enter(target){
  if(leaving)return;leaving=true;
  intro.classList.add('out');body.classList.remove('locked');
  setTimeout(()=>finish(target),reduce?20:1000);
}
intro.addEventListener('pointerdown',e=>{ripple(e.clientX,e.clientY);ripple(e.clientX,e.clientY,'255,90,42');});
emb.addEventListener('click',()=>{emb.classList.remove('pop');void emb.offsetWidth;emb.classList.add('pop');const r=emb.getBoundingClientRect();for(let i=0;i<3;i++)setTimeout(()=>ripple(r.left+r.width/2,r.top+r.height/2,'255,90,42'),i*120);});
$('#enter').addEventListener('click',()=>enter());
intro.querySelector('[data-enter]').addEventListener('click',()=>enter('menu'));
$('#skip').addEventListener('click',()=>{if(leaving)return;leaving=true;finish();});
intro.addEventListener('wheel',e=>{if(e.deltaY>8)enter();},{passive:true});
let ty=null;
intro.addEventListener('touchstart',e=>{ty=e.touches[0].clientY;},{passive:true});
intro.addEventListener('touchmove',e=>{if(ty!==null&&ty-e.touches[0].clientY>40){ty=null;enter();}},{passive:true});
document.addEventListener('keydown',e=>{if(!intro.classList.contains('gone')&&!leaving&&['ArrowDown','PageDown',' '].includes(e.key)&&e.target.tagName!=='BUTTON'){e.preventDefault();enter();}});
addEventListener('resize',()=>{if(!intro.classList.contains('gone')){size();seed();}});
$('#replay').addEventListener('click',()=>{scrollTo({top:0});startIntro();});
if(store.get('sz-visited','')==='1'){$('#welcome').hidden=false;$('#skip').classList.add('ret');}

/* ---------- web orders: on the restaurant's own site the order goes straight to the call center ---------- */
const WEB=window.SZ_WEB&&window.SZ_WEB.url&&window.SZ_WEB.key?window.SZ_WEB:null;
if(WEB){
  const BRID=['sher','nasr','tag','zayed','sahel1','sahel2'];
  const wf=$('#webForm'),cName=$('#cName'),cPhone=$('#cPhone'),cAddr=$('#cAddr'),fErr=$('#fErr'),sendBtn=$('#sendBtn');
  let kind=store.get('sz-kind','delivery')==='pickup'?'pickup':'delivery',sending=false;
  wf.hidden=false;sendBtn.hidden=false;$('#callBtn').classList.replace('pri','gh');$('#copy').hidden=true;
  notes.placeholder='مثلاً: من غير بصل، أو علامة مميزة جنب البيت';
  cName.value=store.get('sz-name','');cPhone.value=store.get('sz-phone','');cAddr.value=store.get('sz-addr','');
  const setKind=k=>{kind=k;store.set('sz-kind',k);$$('[data-k]',wf).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===k)));$('#addrBox').hidden=k!=='delivery';$('#brBox').hidden=k!=='pickup';fErr.hidden=true;};
  wf.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)setKind(b.dataset.k);});
  setKind(kind);
  [[cName,'sz-name'],[cPhone,'sz-phone'],[cAddr,'sz-addr']].forEach(([el,k])=>el.addEventListener('input',()=>{store.set(k,el.value);fErr.hidden=true;el.removeAttribute('aria-invalid');}));
  const phoneOk=s=>{let d=digits(s).replace(/\D/g,'');if(d.startsWith('0020'))d=d.slice(4);if(d.startsWith('20')&&d.length===12)d=d.slice(2);if(/^1[0125]\d{8}$/.test(d))d='0'+d;return /^01[0125]\d{8}$/.test(d)?d:'';};
  const bad=(el,msg)=>{fErr.textContent=msg;fErr.hidden=false;if(el){el.setAttribute('aria-invalid','true');el.focus();}else fErr.scrollIntoView({block:'nearest'});return false;};
  const ERRS={bad_name:'اكتب اسمك (حرفين على الأقل).',bad_phone:'رقم الموبايل مش مظبوط. اكتبه زي 01012345678.',bad_address:'اكتب العنوان بالتفصيل عشان نوصلك.',unavailable:'فيه صنف في طلبك مش متاح دلوقتي. حدّث الصفحة وجرب تاني، أو اتصل بـ 15911.',bad_option:'فيه صنف في طلبك سعره اتغير. حدّث الصفحة وجرب تاني.',too_many:'اتبعت طلبات كتير من الرقم ده في آخر نص ساعة. اتصل بـ 15911 وإحنا نكمل معاك.',busy:'فيه ضغط طلبات دلوقتي. جرب كمان دقيقة، أو اتصل بـ 15911.'};
  const showDone=(j,phone,k)=>{
    const no=j&&j.no,tt=j&&j.total;
    cart={};saveCart();notes.value='';store.del('sz-notes');lnotes={};store.del('sz-lnotes');refresh();
    cartItems.innerHTML=`<div class="empty sent"><span class="ok">${I.check}</span><h3>طلبك وصل${no?` · رقم ${esc(no)}`:''}</h3><p>هنكلمك على <b dir="ltr">${esc(phone)}</b> عشان نأكد الطلب${k==='delivery'?' والعنوان ومصاريف التوصيل':''}.</p><p class="sm">الإجمالي ${egp(tt||0)}${k==='delivery'?' + التوصيل':''}. لو ده أول طلب ليك معانا، هنطلب جزء من المبلغ مقدماً قبل ما الطلب يخرج.</p><a class="btn gh" href="#menu" data-close>رجوع للمنيو</a></div>`;
    live.textContent='طلبك وصل'+(no?' رقم '+no:'');
  };
  sendBtn.addEventListener('click',async()=>{
    if(sending||!count())return;
    const name=cName.value.replace(/\s+/g,' ').trim(),phone=phoneOk(cPhone.value),addr=cAddr.value.trim();
    if(name.length<2)return bad(cName,ERRS.bad_name);
    if(!phone)return bad(cPhone,ERRS.bad_phone);
    if(kind==='delivery'&&addr.length<6)return bad(cAddr,ERRS.bad_address);
    const ls=lines().map(id=>{const i=id.lastIndexOf(':');return {id:id.slice(0,i),k:+id.slice(i+1),q:Math.min(99,cart[id]),note:(lnotes[id]||'').trim().slice(0,100)};});
    sending=true;sendBtn.disabled=true;sendBtn.textContent='بيبعت الطلب...';fErr.hidden=true;
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),15000);
    try{
      const r=await fetch(WEB.url+'/rest/v1/rpc/sz_web_order',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',apikey:WEB.key,Authorization:'Bearer '+WEB.key},
        body:JSON.stringify({p:{name,phone,kind,address:kind==='delivery'?addr:'',branch:kind==='pickup'?(BRID[+bs.value]||''):'',notes:notes.value.trim().slice(0,300),lines:ls}})});
      const j=await r.json().catch(()=>null);
      if(!r.ok){bad(null,ERRS[j&&j.message]||'الطلب مبعتش. جرب تاني، أو اتصل بـ 15911.');return;}
      showDone(j,phone,kind);
    }catch(e){bad(null,'الطلب مبعتش، اتأكد من النت وجرب تاني، أو اتصل بـ 15911.');}
    finally{clearTimeout(tm);sending=false;sendBtn.disabled=false;sendBtn.textContent='ابعت الطلب';}
  });
}

renderTabs();renderMenu();refresh();startIntro();

/* ================= ADMIN: only people who can edit this page see it ================= */
const getCl=()=>{const c=window.claude;return c&&typeof c.use==='function'?c:null;};
const use=n=>{const c=getCl();return c?Promise.resolve().then(()=>c.use(n)).catch(()=>null):Promise.resolve(null);};
const DKEY='sz-admin-draft',OKEY='sz-admin-open';
let canEdit=false,adm=null,D=null,aTab='menu',aCat='',aQ='',aSet=false,saving=false,uploads=0,assetsNS,admOpener=null,dirtyN=0,draftT=0,pendingRev='',oldDraft=null;
let ERR={},ERRC=new Set();
const rawP=new Map();
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const txt=(s,m)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,m);
const when=t=>new Date(t).toLocaleString('ar-EG-u-nu-latn',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'});
const nCh=n=>n===1?'تعديل واحد':n===2?'تعديلين':n<=10?`${n} تعديلات`:`${n} تعديل`;
function parsePrice(s){s=digits(s).replace(/[\s,٬]/g,'').replace(/٫/g,'.');if(!s)return null;const n=Number(s);return Number.isFinite(n)&&n>0&&n<1e7?Math.round(n*100)/100:NaN;}

/* the saved shape of the menu: trimmed text, valid ids, numbers or null for prices */
function clean(d,extra){
  const inf=d.info||{};
  const out={v:1,tpl:DATA.tpl||'',rev:'',at:0,info:{hours:txt(inf.hours,140),wa:digits(txt(inf.wa,24)),event:inf.event!==false},cats:[]};
  const ids=new Set(),cids=new Set();
  (d.cats||[]).forEach(c=>{
    const cid=/^[\w-]{1,40}$/.test(c.id)&&!cids.has(c.id)?c.id:'c'+rid();cids.add(cid);
    const vl=(Array.isArray(c.vl)?c.vl:[]).map(x=>txt(x,24)).filter(Boolean).slice(0,3),max=Math.max(1,vl.length);
    const items=[];
    (c.items||[]).forEach(it=>{
      const id=/^[\w:-]{1,48}$/.test(it.id)&&!ids.has(it.id)?it.id:'i'+rid();ids.add(id);
      let p=(Array.isArray(it.p)?it.p:[]).map(x=>typeof x==='number'&&x>0&&x<1e7?x:null);
      if(p.length>max){const keep=p.slice(0,max),f=p.slice(max).find(x=>x!==null);if(f!==undefined&&keep.every(x=>x===null))keep[0]=f;p=keep;}
      while(p.length&&p[p.length-1]===null)p.pop();
      const o={id,n:txt(it.n,90),p},ds=txt(it.d,320);
      if(ds)o.d=ds;
      if(okImg(it.img))o.img=it.img;
      if(it.off)o.off=true;
      items.push(o);
    });
    out.cats.push({id:cid,n:txt(c.n,40),vl,items});
  });
  return Object.assign(out,extra||{});
}
const BASE=clean(DATA);
function diffCount(){
  const a=BASE,b=clean(D);let n=0;
  const mapI=x=>{const m={};x.cats.forEach(c=>c.items.forEach(it=>{m[it.id]={c:c.id,s:JSON.stringify([it.n,it.d||'',it.p,it.img||'',!!it.off])};}));return m;};
  const ia=mapI(a),ib=mapI(b),ca={},cb={};
  for(const k in ib)if(!ia[k]||ia[k].s!==ib[k].s||ia[k].c!==ib[k].c)n++;
  for(const k in ia)if(!ib[k])n++;
  a.cats.forEach(c=>{ca[c.id]=c;});b.cats.forEach(c=>{cb[c.id]=c;});
  for(const k in cb){
    const x=ca[k],y=cb[k];if(!x){n++;continue;}
    if(x.n!==y.n||x.vl.join('|')!==y.vl.join('|'))n++;
    const oa=x.items.map(i=>i.id).filter(id=>ib[id]&&ib[id].c===k),ob=y.items.map(i=>i.id).filter(id=>ia[id]&&ia[id].c===k);
    if(oa.join()!==ob.join())n++;
  }
  for(const k in ca)if(!cb[k])n++;
  if(a.cats.map(c=>c.id).filter(k=>cb[k]).join()!==b.cats.map(c=>c.id).filter(k=>ca[k]).join())n++;
  ['hours','wa','event'].forEach(k=>{if(a.info[k]!==b.info[k])n++;});
  return n;
}

/* ---------- rebuilding this page with new data ---------- */
function h53(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}a=Math.imul(a^(a>>>16),2246822507);a^=Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507);b^=Math.imul(a^(a>>>13),3266489909);return (4294967296*(2097151&b)+(a>>>0)).toString(36);}
const tplOf=p=>h53(HEAD+'\n'+p.css+'\n'+p.body+'\n'+p.app);
const jsonFor=d=>JSON.stringify(d).replace(/</g,'\\u003c');
const compose=(p,d)=>'<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n'+HEAD+'<style id="sz-css">'+p.css+'</style>\n</head>\n<body class="locked">\n<script type="text/html" id="sz-body">'+p.body+'<\/script>\n<script type="application/json" id="sz-data">'+jsonFor(d)+'<\/script>\n<script id="sz-app">'+p.app+'<\/script>\n</body>\n</html>\n';
async function srcParts(){
  if(!DATA.tpl)return null;
  const p={css:$('#sz-css').textContent,body:$('#sz-body').textContent,app:$('#sz-app').textContent};
  if(tplOf(p)===DATA.tpl)return p;
  try{
    const s=await (await fetch('index.html',{cache:'no-store'})).text(),end='</'+'script>';
    const cut=(a,b)=>{const i=s.indexOf(a);if(i<0)return null;const j=s.indexOf(b,i+a.length);return j<0?null:s.slice(i+a.length,j);};
    const ai=s.indexOf('<script id="sz-app">'),aj=s.lastIndexOf(end);
    const q={css:cut('<style id="sz-css">','</style>'),body:cut('<script type="text/html" id="sz-body">',end),app:ai<0||aj<ai?null:s.slice(ai+20,aj)};
    if(q.css!==null&&q.body!==null&&q.app!==null&&tplOf(q)===DATA.tpl)return q;
  }catch(e){}
  /* the page as served differs from the one saved (the host may adjust it): use it only if it is whole */
  const ok=p.css.length>2000&&!/<\/style/i.test(p.css)&&p.body.includes('id="site"')&&p.app.includes('sz-data')&&!/<\/script|<!-{2}/i.test(p.body+p.app);
  return ok?p:null;
}

/* ---------- drafts survive a reload, in this browser only ---------- */
function readDraft(){try{const d=JSON.parse(localStorage.getItem(DKEY)||'null');return d&&d.data&&Array.isArray(d.data.cats)?d:null}catch(e){return null}}
function writeDraft(now){
  clearTimeout(draftT);
  const w=()=>{if(!D)return;try{if(dirtyN||pendingRev)localStorage.setItem(DKEY,JSON.stringify({base:DATA.rev||'',at:Date.now(),pending:pendingRev,data:D}));else localStorage.removeItem(DKEY);}catch(e){}};
  if(now)w();else draftT=setTimeout(w,300);
}
let justSaved=false;
{const dr=readDraft();if(dr&&dr.pending&&dr.pending===DATA.rev){store.del(DKEY);justSaved=true;}}

/* ---------- admin view ---------- */
const setStatus=(m,k)=>{const s=$('#ast');s.textContent=m;s.className='ast'+(k?' '+k:'');};
function status(){
  if(!adm)return;
  dirtyN=diffCount();
  $('#aSave').disabled=saving||uploads>0||!dirtyN;
  $('#aDiscard').hidden=!dirtyN||saving;
  if(saving)return;
  if(uploads)return setStatus('بترفع الصورة…','busy');
  if(dirtyN)return setStatus(`${nCh(dirtyN)} لسه متحفظتش`,'dirty');
  setStatus(DATA.at?`كله محفوظ · آخر حفظ ${when(DATA.at)}`:'كله محفوظ ومنشور');
}
function touch(re){if(re)renderAdm();status();writeDraft();}
const focusSave=()=>{const s=$('#aSave');if(!s.disabled)s.focus();else adm.focus({preventScroll:true});};
const curCat=()=>D.cats.find(c=>c.id===aCat);
function find(el){
  const card=el&&el.closest('.ac');if(!card)return null;
  const id=card.dataset.id;
  for(const c of D.cats){const i=c.items.findIndex(x=>x.id===id);if(i>=0)return {c,i,it:c.items[i],card};}
  return null;
}
function focusCard(id,act){
  const card=$$('.ac',adm).find(x=>x.dataset.id===id);if(!card)return;
  let b=act&&card.querySelector(`[data-act="${act}"]:not([disabled])`);
  if(!b)b=card.querySelector('[data-f="n"]');
  b.focus({preventScroll:true});card.scrollIntoView({block:'nearest',behavior:reduce?'auto':'smooth'});
}

function buildAdmin(){
  body.insertAdjacentHTML('beforeend',`<div class="adm" id="adm" role="dialog" aria-modal="true" aria-labelledby="admT" tabindex="-1" hidden>
<header class="ah">
  <img class="lg" src="img/logo.png" alt="" width="364" height="162">
  <div class="aht"><h2 id="admT">لوحة التحكم</h2><p class="ast" id="ast" role="status"></p><button class="alink" type="button" id="aDiscard" hidden>ارجع لآخر نسخة محفوظة</button></div>
  <button class="btn pri s" type="button" id="aSave" disabled>${I.check}<span>حفظ ونشر</span></button>
  <button class="x" type="button" id="aClose" aria-label="اقفل لوحة التحكم">${I.x}</button>
</header>
<div class="anote" id="aDraft" hidden><p></p><div><button class="ab" type="button" id="aDrY">رجّعها</button><button class="ab" type="button" id="aDrN">امسحها</button></div></div>
<div class="atabs" role="tablist" aria-label="أجزاء لوحة التحكم"><button class="atab" role="tab" type="button" id="atM" aria-controls="aMenu">المنيو والأسعار</button><button class="atab" role="tab" type="button" id="atI" aria-controls="aInfo">بيانات المطعم</button></div>
<div class="abody" id="aMenu" role="tabpanel" aria-labelledby="atM"><div class="agrid"><nav class="acats" id="aCats" aria-label="أقسام المنيو"></nav><div class="amain">
  <div class="search asr" role="search">${I.search}<input id="aQ" type="search" placeholder="دوّر على صنف بالاسم" aria-label="دوّر على صنف عشان تعدّله" autocomplete="off" enterkeyhint="search"><button class="qx" id="aQx" type="button" aria-label="امسح البحث" hidden>${I.x}</button></div>
  <div id="aList"></div>
</div></div></div>
<div class="abody" id="aInfo" role="tabpanel" aria-labelledby="atI" hidden><div class="ainfo">
  <div class="af"><label for="iHours">مواعيد العمل</label><input id="iHours" maxlength="140" autocomplete="off" placeholder="مثلاً: يوميًا من 1 الظهر لحد 2 بالليل"><p class="ahelp">بتظهر للزباين في قسم الفروع. سيبها فاضية لو مش عايزها تظهر.</p></div>
  <div class="af"><label for="iWa">رقم واتساب للطلبات <small>(اختياري)</small></label><input id="iWa" type="tel" inputmode="tel" dir="ltr" maxlength="24" autocomplete="off" placeholder="01xxxxxxxxx" aria-describedby="iWaH"><p class="ahelp" id="iWaH">لو كتبته، هيظهر للزبون زرار «ابعت الطلب واتساب» في سلة الطلب، والطلب بيوصلك مكتوب جاهز.</p></div>
  <label class="tgl"><input type="checkbox" role="switch" id="iEv"><span aria-hidden="true"></span>إظهار إعلان حفلة الكريسماس في فرع شيراتون</label>
  <div class="aabout"><h3>الحفظ بيشتغل إزاي</h3><ul>
    <li>تعديلاتك بتفضل عندك في المتصفح ده لحد ما تدوس «حفظ ونشر»، ومحدش من الزباين بيشوفها قبل كده.</li>
    <li>«حفظ ونشر» بيحدّث الصفحة لكل الزباين، وبيعمل نسخة جديدة منها تقدر ترجعلها من سجل النسخ في Claude.</li>
    <li>الصور بتتصغّر لوحدها قبل ما تترفع، عشان الصفحة تفضل سريعة.</li>
  </ul></div>
</div></div>
<input type="file" id="aFile" accept="image/jpeg,image/png,image/webp,image/*" hidden>
</div>`);
  adm=$('#adm');
  adm.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeAdmin();return;}
    trap(adm,e);
  });
  $('#aClose').addEventListener('click',closeAdmin);
  $('#aSave').addEventListener('click',save);
  $('#aDiscard').addEventListener('click',()=>{
    const prev=D,prevRaw=new Map(rawP);
    D=clean(DATA);rawP.clear();ERR={};ERRC=new Set();aSet=false;
    if(!D.cats.some(c=>c.id===aCat))aCat=D.cats.length?D.cats[0].id:'';
    touch(true);focusSave();
    toast('رجعت لآخر نسخة محفوظة.','تراجع',()=>{D=prev;prevRaw.forEach((v,k)=>rawP.set(k,v));touch(true);});
  });
  $('#aDrY').addEventListener('click',()=>{if(oldDraft){D=clean(oldDraft.data);if(!D.cats.some(c=>c.id===aCat))aCat=D.cats.length?D.cats[0].id:'';}oldDraft=null;$('#aDraft').hidden=true;touch(true);focusSave();});
  $('#aDrN').addEventListener('click',()=>{oldDraft=null;$('#aDraft').hidden=true;writeDraft(true);focusSave();});
  const tabsA=[$('#atM'),$('#atI')];
  tabsA.forEach((t,i)=>t.addEventListener('click',()=>{aTab=i?'info':'menu';renderAdm();}));
  $('.atabs',adm).addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();aTab=aTab==='menu'?'info':'menu';renderAdm();(aTab==='menu'?tabsA[0]:tabsA[1]).focus();});
  $('#aCats').addEventListener('click',e=>{
    const b=e.target.closest('[data-acat]');
    if(b){aCat=b.dataset.acat;aQ='';$('#aQ').value='';$('#aQx').hidden=true;aSet=false;renderAdm();$('#aMenu').scrollTop=0;const nb=$$('#aCats [data-acat]').find(x=>x.dataset.acat===aCat);if(nb)nb.focus({preventScroll:true});}
    else if(e.target.closest('[data-act="cadd"]'))addCat();
  });
  const aQ$=$('#aQ');let qt=0;
  aQ$.addEventListener('input',()=>{$('#aQx').hidden=!aQ$.value;clearTimeout(qt);qt=setTimeout(()=>{aQ=aQ$.value.trim();renderAdm();},160);});
  $('#aQx').addEventListener('click',()=>{aQ$.value='';aQ='';$('#aQx').hidden=true;renderAdm();aQ$.focus();});
  const L=$('#aList');
  L.addEventListener('input',e=>{
    const t=e.target,cf=t.dataset.cf,f=t.dataset.f;
    if(cf==='n'){const c=curCat();if(!c)return;c.n=t.value;ERRC.delete(c.id);const b=$$('#aCats [data-acat]').find(x=>x.dataset.acat===c.id);if(b)b.querySelector('span').textContent=txt(c.n,40)||'قسم من غير اسم';const h=$('.ach h3',adm);if(h)h.textContent=txt(c.n,40)||'قسم من غير اسم';t.removeAttribute('aria-invalid');touch();return;}
    if(!f)return;
    const r=find(t);if(!r)return;
    if(f==='n')r.it.n=t.value;
    else if(f==='d')r.it.d=t.value;
    else if(f==='p'){
      const v=+t.dataset.v,x=parsePrice(t.value),k=r.it.id+'|'+v;
      while(r.it.p.length<=v)r.it.p.push(null);
      if(Number.isNaN(x)){rawP.set(k,t.value);r.it.p[v]=null;}else{rawP.delete(k);r.it.p[v]=x;}
    }
    else if(f==='on'){r.it.off=!t.checked;r.card.classList.toggle('off',r.it.off);}
    if(ERR[r.it.id]){delete ERR[r.it.id];r.card.classList.remove('bad');$$('[aria-invalid]',r.card).forEach(x=>x.removeAttribute('aria-invalid'));const er=r.card.querySelector('.aerr');er.hidden=true;er.textContent='';}
    touch();
  });
  L.addEventListener('change',e=>{
    if(e.target.dataset.cf!=='vl')return;
    const c=curCat();if(!c)return;
    c.vl=e.target.value.split(/[,،\/|]+/).map(s=>txt(s,24)).filter(Boolean).slice(0,3);
    touch(true);const f=$('[data-cf="vl"]',adm);if(f)f.focus();
  });
  adm.addEventListener('click',e=>{
    const b=e.target.closest('[data-act]');if(!b||!adm.contains(b)||b.closest('#aCats'))return;
    const act=b.dataset.act,r=find(b);
    if(act==='photo'&&r)pickPhoto(r.it.id);
    else if(act==='unphoto'&&r){const old=r.it.img;delete r.it.img;touch(true);focusCard(r.it.id,'photo');toast('اتشالت الصورة.','تراجع',()=>{const x=findId(r.it.id);if(x){x.it.img=old;touch(true);}});}
    else if((act==='up'||act==='down')&&r){const j=r.i+(act==='up'?-1:1);if(j<0||j>=r.c.items.length)return;const a=r.c.items;[a[r.i],a[j]]=[a[j],a[r.i]];touch(true);focusCard(r.it.id,act);}
    else if(act==='del'&&r)delItem(r);
    else if(act==='add')addItem();
    else if(act==='cadd')addCat();
    else if(act==='cset'){aSet=!aSet;renderAdm();const t=$('[data-act="cset"]',adm);if(t)t.focus();}
    else if(act==='cup'||act==='cdown')moveCat(act==='cup'?-1:1);
    else if(act==='cdel')delCat();
  });
  const iH=$('#iHours'),iW=$('#iWa'),iE=$('#iEv');
  iH.addEventListener('input',()=>{D.info.hours=iH.value;touch();});
  iW.addEventListener('input',()=>{D.info.wa=iW.value;const bad=txt(iW.value,24)&&!waNum(iW.value);if(!bad)iW.removeAttribute('aria-invalid');$('#iWaH').textContent=bad?'الرقم ده مش مظبوط. اكتبه زي 01xxxxxxxxx':'لو كتبته، هيظهر للزبون زرار «ابعت الطلب واتساب» في سلة الطلب، والطلب بيوصلك مكتوب جاهز.';touch();});
  iE.addEventListener('change',()=>{D.info.event=iE.checked;touch();});
  $('#aFile').addEventListener('change',onFile);
}
const findId=id=>{for(const c of D.cats){const i=c.items.findIndex(x=>x.id===id);if(i>=0)return {c,i,it:c.items[i]};}return null;};
function delItem(r){
  r.c.items.splice(r.i,1);delete ERR[r.it.id];[...rawP.keys()].forEach(k=>{if(k.startsWith(r.it.id+'|'))rawP.delete(k);});
  touch(true);
  const next=r.c.items[r.i]||r.c.items[r.i-1];
  if(next)focusCard(next.id,'del');else{const a=$('[data-act="add"]',adm);if(a)a.focus();}
  toast(`اتحذف «${txt(r.it.n,40)||'صنف من غير اسم'}».`,'تراجع',()=>{const c=D.cats.find(x=>x.id===r.c.id);if(!c)return;c.items.splice(Math.min(r.i,c.items.length),0,r.it);if(!aQ)aCat=c.id;touch(true);focusCard(r.it.id,'del');});
}
function addItem(){
  const c=curCat();if(!c)return;
  const it={id:'i'+rid(),n:'',p:[]};c.items.unshift(it);
  touch(true);
  const f=$$('.ac',adm).find(x=>x.dataset.id===it.id);if(f){f.querySelector('[data-f="n"]').focus({preventScroll:true});f.scrollIntoView({block:'nearest'});}
}
function addCat(){
  const c={id:'c'+rid(),n:'قسم جديد',vl:[],items:[]};D.cats.push(c);
  aCat=c.id;aQ='';$('#aQ').value='';$('#aQx').hidden=true;aSet=true;aTab='menu';
  touch(true);const f=$('[data-cf="n"]',adm);if(f){f.focus();f.select();}
}
function moveCat(d){
  const i=D.cats.findIndex(c=>c.id===aCat),j=i+d;if(i<0||j<0||j>=D.cats.length)return;
  [D.cats[i],D.cats[j]]=[D.cats[j],D.cats[i]];touch(true);
  const b=$(`[data-act="${d<0?'cup':'cdown'}"]:not([disabled])`,adm)||$('[data-act="cset"]',adm);if(b)b.focus();
}
function delCat(){
  const i=D.cats.findIndex(c=>c.id===aCat);if(i<0)return;
  const [c]=D.cats.splice(i,1);ERRC.delete(c.id);aSet=false;
  aCat=(D.cats[i]||D.cats[i-1]||{}).id||'';
  touch(true);const b=$('#aCats [aria-current="true"]')||$('#aCats [data-act="cadd"]');if(b)b.focus();
  toast(`اتحذف قسم «${txt(c.n,40)||'من غير اسم'}»${c.items.length?` و${nItems(c.items.length)} جواه`:''}.`,'تراجع',()=>{D.cats.splice(Math.min(i,D.cats.length),0,c);aCat=c.id;touch(true);});
}

function renderAdm(){
  if(!adm)return;
  const m=aTab==='menu';
  $('#atM').setAttribute('aria-selected',m);$('#atI').setAttribute('aria-selected',!m);
  $('#atM').tabIndex=m?0:-1;$('#atI').tabIndex=m?-1:0;
  $('#aMenu').hidden=!m;$('#aInfo').hidden=m;
  if(!m){
    const iH=$('#iHours'),iW=$('#iWa');
    if(document.activeElement!==iH)iH.value=D.info.hours||'';
    if(document.activeElement!==iW)iW.value=D.info.wa||'';
    $('#iEv').checked=D.info.event!==false;
    return;
  }
  $('#aCats').innerHTML=D.cats.map(c=>`<button class="acb${ERRC.has(c.id)?' bad':''}" type="button" data-acat="${esc(c.id)}" aria-current="${!aQ&&c.id===aCat}"><span>${esc(txt(c.n,40)||'قسم من غير اسم')}</span><small>${c.items.length}</small></button>`).join('')+`<button class="acb new" type="button" data-act="cadd">${I.plus}<span>قسم جديد</span></button>`;
  const L=$('#aList');
  if(aQ){
    const q=norm(aQ),res=[];
    D.cats.forEach(c=>c.items.forEach(it=>{if(norm(`${it.n} ${it.d||''}`).includes(q))res.push(card(c,it,true));}));
    L.innerHTML=`<p class="acnt" role="status">${res.length?`${plRes(res.length)} لـ «${esc(aQ)}»`:`مفيش أصناف فيها «${esc(aQ)}».`}</p>`+res.join('');
    return;
  }
  const c=curCat();
  if(!c){L.innerHTML=`<div class="aempty"><p>مفيش أقسام في المنيو.</p><button class="btn pri s" type="button" data-act="cadd">${I.plus}<span>قسم جديد</span></button></div>`;return;}
  const i=D.cats.indexOf(c),nm=esc(txt(c.n,40)||'قسم من غير اسم');
  L.innerHTML=`<div class="ach"><div><h3>${nm}</h3><span class="n">${c.items.length?nItems(c.items.length):'فاضي'}${c.vl.length>1?` · بأحجام: ${esc(c.vl.join('، '))}`:''}</span></div><button class="ab" type="button" data-act="cset" aria-expanded="${aSet}" aria-controls="aSet">${I.gear}<span>إعدادات القسم</span></button></div>
<div class="acset" id="aSet"${aSet?'':' hidden'}>
  <label class="af"><span>اسم القسم</span><input data-cf="n" value="${esc(c.n)}" maxlength="40" autocomplete="off"${ERRC.has(c.id)&&!txt(c.n,40)?' aria-invalid="true"':''}></label>
  <label class="af"><span>الأحجام أو الاختيارات <small>(اختياري)</small></span><input data-cf="vl" value="${esc(c.vl.join('، '))}" maxlength="80" autocomplete="off" placeholder="مثلاً: صغير، كبير"></label>
  <p class="ahelp">لو كتبت اختيارين أو أكتر وبينهم فاصلة، هيبقى لكل صنف سعر لكل اختيار. سيبها فاضية لو كل صنف له سعر واحد.</p>
  <div class="arow"><button class="ab" type="button" data-act="cup"${i===0?' disabled':''}>${I.up}<span>طلّع القسم</span></button><button class="ab" type="button" data-act="cdown"${i===D.cats.length-1?' disabled':''}>${I.down}<span>نزّل القسم</span></button><button class="ab del" type="button" data-act="cdel">${I.trash}<span>احذف القسم</span></button></div>
</div>
<button class="addi" type="button" data-act="add">${I.plus}<span>أضف صنف جديد في «${nm}»</span></button>
${c.items.length?c.items.map(it=>card(c,it,false)).join(''):'<p class="aempty">القسم ده فاضي. أضف أول صنف من الزرار اللي فوق.</p>'}`;
}
function card(c,it,showCat){
  const ph=imgUrl(it.img),vl=c.vl.length>1?c.vl:[''],a=c.items,i=a.indexOf(it),nm=esc(txt(it.n,90)||'صنف جديد'),eid='e-'+esc(it.id),E=ERR[it.id],er=E?E.msg:'';
  const bad=k=>!!E&&(k==='n'?E.fn:E.fp);
  const prices=vl.map((l,v)=>{const k=it.id+'|'+v,val=rawP.has(k)?rawP.get(k):(it.p[v]!=null?String(it.p[v]):'');return `<label class="af"><span>${l?`سعر ${esc(l)}`:'السعر'}</span><span class="pin"><input data-f="p" data-v="${v}" inputmode="decimal" autocomplete="off" value="${esc(val)}" aria-describedby="${eid}"${bad('p')?' aria-invalid="true"':''}><i>ج.م</i></span></label>`;}).join('');
  return `<article class="ac${it.off?' off':''}${er?' bad':''}" data-id="${esc(it.id)}">
<div class="aph${ph?' has':''}">${ph?`<img src="${esc(ph)}" alt="">`:`<span class="ph0">${I.cam}<b>أضف صورة</b></span>`}<button class="aphb" type="button" data-act="photo" aria-label="${ph?'غيّر صورة':'أضف صورة لـ'} ${nm}"></button></div>
<div class="afs">${showCat?`<span class="acat">${esc(c.n)}</span>`:''}
  <label class="af"><span>اسم الصنف</span><input data-f="n" value="${esc(it.n)}" maxlength="90" autocomplete="off" placeholder="مثلاً: جمبري بالكاري" aria-describedby="${eid}"${bad('n')?' aria-invalid="true"':''}></label>
  <label class="af"><span>الوصف <small>(اختياري)</small></span><textarea data-f="d" rows="2" maxlength="320" placeholder="المكونات أو الطريقة">${esc(it.d||'')}</textarea></label>
  <div class="aprs">${prices}</div>
  <p class="aerr" id="${eid}"${er?'':' hidden'}>${esc(er)}</p>
</div>
<div class="aft">
  <label class="tgl"><input type="checkbox" role="switch" data-f="on"${it.off?'':' checked'}><span aria-hidden="true"></span>ظاهر في المنيو</label>
  ${ph?`<button class="ab" type="button" data-act="unphoto">${I.x}<span>شيل الصورة</span></button>`:''}
  <span class="aord">${showCat?'':`<button class="ab i" type="button" data-act="up" aria-label="طلّع ${nm} لفوق"${i===0?' disabled':''}>${I.up}</button><button class="ab i" type="button" data-act="down" aria-label="نزّل ${nm} لتحت"${i===a.length-1?' disabled':''}>${I.down}</button>`}<button class="ab del" type="button" data-act="del" aria-label="احذف ${nm}">${I.trash}<span aria-hidden="true">احذف</span></button></span>
</div>
</article>`;
}

/* ---------- photos: shrink in the browser, then upload ---------- */
let photoFor='';
function pickPhoto(id){photoFor=id;const f=$('#aFile');f.value='';f.click();}
async function shrink(file,max,q){
  let src=null,w=0,h=0,url='';
  try{src=await createImageBitmap(file);w=src.width;h=src.height;}
  catch(e){url=URL.createObjectURL(file);src=await new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url;});w=src.naturalWidth;h=src.naturalHeight;}
  if(!w||!h)throw {code:'decode'};
  const s=Math.min(1,max/Math.max(w,h)),cw=Math.max(1,Math.round(w*s)),ch=Math.max(1,Math.round(h*s));
  const c=document.createElement('canvas');c.width=cw;c.height=ch;
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,cw,ch);
  if(src.close)src.close();if(url)URL.revokeObjectURL(url);
  const tb=(t,qq)=>new Promise(ok=>c.toBlob(ok,t,qq));
  let b=await tb('image/webp',q);if(!b||b.type!=='image/webp')b=await tb('image/jpeg',q);
  if(!b)throw {code:'decode'};
  return b;
}
const asData=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b);});
async function onFile(){
  const file=$('#aFile').files[0],id=photoFor;if(!file||!id)return;
  const busy=on=>{const c=$$('.ac',adm).find(x=>x.dataset.id===id);if(c)c.querySelector('.aph').classList.toggle('busy',on);};
  if(file.size>40*1024*1024){toast('الصورة دي كبيرة أوي. اختار صورة أصغر من 40 ميجا.');return;}
  uploads++;busy(true);status();
  try{
    if(assetsNS===undefined)assetsNS=await use('assets');
    let ref='';
    if(assetsNS){
      try{const r=await assetsNS.upload(await shrink(file,1000,.82));ref='asset:'+r.id;}
      catch(e){if(!e||!['not_granted','capability_disabled','capability_removed','upstream_auth'].includes(e.code))throw e;assetsNS=null;}
    }
    if(!ref)ref=await asData(await shrink(file,520,.72));
    if(!okImg(ref))throw {code:'decode'};
    const r=findId(id);
    if(r){r.it.img=ref;uploads--;touch(true);focusCard(id,'photo');toast('الصورة اتحطت. هتظهر للزباين بعد «حفظ ونشر».');return;}
  }catch(e){
    const c=e&&e.code;
    toast(c==='decode'||c==='unsupported_type'?'مقدرتش أفتح الصورة دي. جرّب صورة JPG أو PNG.':c==='too_large'?'الصورة كبيرة أوي، جرّب صورة أصغر.':c==='quota_or_state'?'مساحة الصور خلصت. شيل صور مش محتاجها وجرّب تاني.':c==='rate_limited'?'استنى دقيقة وجرّب تاني.':'الصورة مترفعتش. جرّب تاني.');
  }
  uploads--;busy(false);status();
}

/* ---------- check, then save and publish ---------- */
function validate(){
  const errs=[];
  D.cats.forEach(c=>{
    if(!txt(c.n,40))errs.push({cat:c.id,msg:'القسم ده محتاج اسم.'});
    c.items.forEach(it=>{
      const fn=!txt(it.n,90),fr=[...rawP.keys()].some(k=>k.startsWith(it.id+'|')),fp=!fr&&!it.off&&!(it.p||[]).some(x=>typeof x==='number'&&x>0),m=[];
      if(fn)m.push('اكتب اسم الصنف');
      if(fr)m.push('السعر لازم يبقى أرقام بس');
      if(fp)m.push('حط سعر للصنف، أو اقفل «ظاهر في المنيو»');
      if(m.length)errs.push({cat:c.id,id:it.id,msg:m.join('، ')+'.',fn,fp:fr||fp});
    });
  });
  if(txt(D.info.wa,24)&&!waNum(D.info.wa))errs.push({info:'wa',msg:'رقم الواتساب مش مظبوط.'});
  return errs;
}
function showErrors(errs){
  ERR={};ERRC=new Set();
  errs.forEach(x=>{if(x.id)ERR[x.id]={msg:x.msg,fn:x.fn,fp:x.fp};if(x.cat)ERRC.add(x.cat);});
  const f=errs[0];
  setStatus(errs.length===1?'فيه حاجة محتاجة تتصلح قبل الحفظ.':`فيه ${errs.length} حاجات محتاجة تتصلح قبل الحفظ.`,'err');
  if(f.info){aTab='info';renderAdm();const w=$('#iWa');w.setAttribute('aria-invalid','true');w.focus();return;}
  aTab='menu';aQ='';$('#aQ').value='';$('#aQx').hidden=true;aCat=f.cat;
  if(!f.id)aSet=true;
  renderAdm();
  if(f.id){const card=$$('.ac',adm).find(x=>x.dataset.id===f.id);const el=card&&(card.querySelector('[aria-invalid="true"]')||card.querySelector('[data-f="n"]'));if(el){el.focus({preventScroll:true});card.scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});}}
  else{const n=$('[data-cf="n"]',adm);if(n){n.setAttribute('aria-invalid','true');n.focus();}}
}
function pubErr(e){
  const c=e&&e.code;
  if(c==='conflict')return 'فيه نسخة أحدث من الصفحة اتنشرت، والصفحة هتتحدّث دلوقتي. تعديلاتك متسجلة في المتصفح ده وتقدر ترجّعها بعد التحديث.';
  if(['not_writer','not_granted','consent_required','capability_disabled','capability_removed','not_declared'].includes(c))return 'الحساب ده مش مسموح له يحفظ تعديلات على الصفحة.';
  if(c==='too_large')return 'الصفحة بقت أكبر من المسموح. شيل شوية صور وجرّب تاني.';
  if(c==='rate_limited')return 'اتحفظ كتير في وقت قليل. استنى دقيقة وجرّب تاني.';
  if(c==='invalid_content'||c==='transform_error')return 'حصلت مشكلة في تجهيز الصفحة. تعديلاتك متسجلة هنا، ابعت لـ Claude.';
  return 'الحفظ مكملش، غالبًا مشكلة في النت. جرّب تاني.';
}
async function save(){
  if(saving||uploads||!dirtyN)return;
  const errs=validate();
  if(errs.length){showErrors(errs);return;}
  ERR={};ERRC=new Set();
  /* edits made while the page is being published would be lost on the reload, so hold them */
  const lock=on=>$$('.abody',adm).forEach(x=>{x.inert=on;});
  if(document.activeElement===$('#aSave'))adm.focus({preventScroll:true});
  saving=true;lock(true);status();setStatus('بيتحفظ وبينزل على الموقع…','busy');
  const fail=m=>{saving=false;lock(false);status();setStatus(m,'err');};
  const p=await srcParts(),art=p?await use('artifact'):null;
  if(!p||!art){fail(p?'الحفظ مش متاح هنا. افتح الصفحة من حسابك على Claude.':'مقدرتش أجهّز الصفحة للحفظ. تعديلاتك متسجلة هنا، ابعت لـ Claude.');return;}
  const rev=rid(),data=clean(D,{rev,at:Date.now(),tpl:tplOf(p)});
  pendingRev=rev;writeDraft(true);
  try{
    try{await art.publish(compose(p,data));}
    catch(e){if(!e||e.code!=='upstream_error')throw e;await new Promise(ok=>setTimeout(ok,1200+Math.random()*1500));await art.publish(compose(p,data));}
    setStatus('اتحفظ. الصفحة بتتحدّث دلوقتي…','ok');live.textContent='اتحفظت التعديلات';
    setTimeout(()=>setStatus('اتحفظ ونزل على الموقع. لو الصفحة متحدّثتش لوحدها، اعمل تحديث.','ok'),9000);
  }catch(e){
    pendingRev='';writeDraft(true);fail(pubErr(e));
  }
}

function openAdmin(){
  if(!canEdit)return;
  if(!adm)buildAdmin();
  if(!introGone){leaving=true;finish();}
  closeCart();closeLb();
  if(!D){
    D=clean(DATA);
    const dr=readDraft();
    if(dr&&!(dr.pending&&dr.pending===DATA.rev)){oldDraft=dr;$('#aDraft p').textContent=`عندك تعديلات متحفظتش من ${when(dr.at)}.`+(dr.base!==(DATA.rev||'')?' المنيو اتحفظ بعدها، فلو رجّعتها هتكتب فوق آخر نسخة.':' تحب ترجّعها؟');$('#aDraft').hidden=false;}
  }
  if(!aCat||!D.cats.some(c=>c.id===aCat))aCat=D.cats.length?D.cats[0].id:'';
  const ae=document.activeElement;admOpener=ae&&ae.matches('button,a[href]')?ae:null;
  adm.appendChild(toastEl);
  adm.hidden=false;site.inert=true;body.classList.add('noscroll');obar.classList.remove('on');
  sess.set(OKEY,'1');
  renderAdm();status();
  if(mayFocus())adm.focus({preventScroll:true});
}
function closeAdmin(){
  if(!adm||adm.hidden)return;
  adm.hidden=true;body.appendChild(toastEl);site.inert=false;body.classList.remove('noscroll');updateBar();sess.del(OKEY);
  const o=admOpener&&admOpener.isConnected&&!adm.contains(admOpener)?admOpener:$('#ownEdit');
  if(o&&o.getClientRects().length)o.focus({preventScroll:true});
}
$('#ownEdit').addEventListener('click',openAdmin);
addEventListener('hashchange',()=>{if(location.hash==='#admin')openAdmin();});
(async()=>{
  for(let i=0;!getCl()&&i<12;i++)await new Promise(ok=>setTimeout(ok,250));
  if(!getCl()){if(location.hash==='#admin')toast('لوحة التحكم بتفتح من صفحة شرمب زون على Claude بس.');return;}
  const u=await use('user');
  try{canEdit=!!(u&&await u.canEdit());}catch(e){canEdit=false;}
  if(!canEdit){if(location.hash==='#admin')toast('لوحة التحكم لصاحب الصفحة بس، وهو داخل بحسابه على Claude.');return;}
  $('#ownbar').hidden=false;
  if(location.hash==='#admin'||sess.get(OKEY)==='1')openAdmin();
  if(justSaved)toast('اتحفظت التعديلات ونزلت على الموقع.');
})();
}
