'use strict';
/* Shrimp Zone — call center & branches system (demo build: data kept in this browser) */
const MENU0 = JSON.parse(document.getElementById('menu').textContent);
const M = () => S.menu;
const KEY = 'sz-pos-v2';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const now = () => Date.now();
const uid = () => Math.random().toString(36).slice(2, 10);
const fmtT = t => new Date(t).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
const fmtD = t => new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const normPhone = p => { let s = String(p || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (s.startsWith('0020')) s = s.slice(4); if (s.startsWith('20') && s.length === 12) s = '0' + s.slice(2); return s; };

const ROLES = { admin: 'أدمن', sup: 'مشرف', call: 'كول سنتر', cash: 'كاشير', kitch: 'مطبخ' };
const BR_ROLES = ['cash', 'kitch'];
const TYPES = { delivery: 'دليفري', pickup: 'استلام من الفرع', dine: 'صالة' };
const ST = { web: 'من الموقع: مستني تأكيد', hold: 'هولد: مستني المقدم', new: 'جديد', prep: 'بيتجهز', ready: 'جاهز', out: 'مع الطيار', done: 'اتقفل', cancel: 'ملغي' };
const stLabel = o => o.status === 'done' && o.type === 'delivery' ? 'وصل للعميل' : o.status === 'ready' && o.type === 'delivery' ? 'جاهز، مستني طيار' : ST[o.status];
const STEPS = { delivery: [['new', 'وصل الفرع'], ['prep', 'بيتجهز'], ['ready', 'جاهز'], ['out', 'في الطريق'], ['done', 'وصل']], pickup: [['new', 'اتسجل'], ['prep', 'بيتجهز'], ['ready', 'جاهز للاستلام'], ['done', 'استلم']], dine: [['prep', 'في المطبخ'], ['ready', 'اتقدم'], ['done', 'اتدفع']] };
function stepper(o) {
  if (o.status === 'cancel' || o.status === 'hold' || o.status === 'web') return '';
  const steps = STEPS[o.type], t = o.times || {}, cur = steps.findIndex(s => s[0] === o.status);
  return `<div class="steps">${steps.map(([k, n], i) => `<div class="${i < cur || o.status === 'done' ? 'did' : i === cur ? 'cur' : ''}"><i></i><span>${n}</span><small class="num">${t[k] ? fmtT(t[k]) : ''}</small></div>`).join('')}</div>`;
}
const drv = id => (S.drivers || []).find(d => d.id === id);
const PAYS = { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي', wallet: 'فودافون كاش' };

function seedDrivers(branches) {
  const names = ['سعيد', 'مصطفى', 'عمرو', 'إسلام', 'حسن', 'كريم', 'يوسف', 'محمود', 'علي', 'طارق', 'شريف', 'وليد'];
  return branches.flatMap((b, i) => [0, 1].map(k => ({ id: uid(), n: names[(i * 2 + k) % names.length], phone: '', branch: b.id })));
}
function seed() {
  const branches = [
    { id: 'sher', n: 'شيراتون', addr: 'مول سكاي لاين، ش المشير أحمد إسماعيل' },
    { id: 'nasr', n: 'مدينة نصر', addr: '19 ش عباس العقاد أمام الحديقة الدولية' },
    { id: 'tag', n: 'التجمع', addr: 'شل أوت مدخل الرحاب، ميدان الأسود' },
    { id: 'zayed', n: 'زايد', addr: 'شيل أوت، محور 26 يوليو أمام أركان' },
    { id: 'sahel1', n: 'الساحل 1', addr: 'MARINA 5 أمام فندق روتانا، لسان الوزراء' },
    { id: 'sahel2', n: 'الساحل 2', addr: 'أمواج، مول سكاي كورت بجوار واحة خطاب' },
  ];
  const A = (n, branch, fee) => ({ id: uid(), n, branch, fee });
  const areas = [
    A('شيراتون', 'sher', 25), A('مصر الجديدة', 'sher', 35), A('النزهة', 'sher', 35), A('ألماظة', 'sher', 35), A('العباسية', 'sher', 45),
    A('مدينة نصر - الحي السابع', 'nasr', 25), A('مدينة نصر - الحي العاشر', 'nasr', 30), A('مكرم عبيد', 'nasr', 25), A('عباس العقاد', 'nasr', 20), A('الحي الثامن', 'nasr', 30),
    A('التجمع الخامس', 'tag', 30), A('الرحاب', 'tag', 20), A('مدينتي', 'tag', 40), A('التجمع الأول', 'tag', 35), A('الشروق', 'tag', 50),
    A('الشيخ زايد', 'zayed', 25), A('6 أكتوبر', 'zayed', 40), A('بيفرلي هيلز', 'zayed', 30), A('الحي المتميز', 'zayed', 45),
    A('مارينا', 'sahel1', 30), A('العلمين الجديدة', 'sahel1', 50),
    A('أمواج', 'sahel2', 20), A('سيدي عبد الرحمن', 'sahel2', 40), A('رأس الحكمة', 'sahel2', 60),
  ];
  const users = [
    { id: 'u1', login: 'admin', n: 'الأدمن', role: 'admin', pin: '1111' },
    { id: 'u2', login: 'karim', n: 'أستاذ كريم (مشرف)', role: 'sup', pin: '2222' },
    { id: 'u3', login: 'mona', n: 'منى (كول سنتر)', role: 'call', pin: '3333' },
    { id: 'u4', login: 'ahmed', n: 'أحمد (كول سنتر)', role: 'call', pin: '3334' },
  ];
  branches.forEach((b, i) => users.push({ id: 'c' + b.id, login: b.id, n: 'كاشير ' + b.n, role: 'cash', pin: '40' + String(i + 1).padStart(2, '0'), branch: b.id }));
  branches.forEach((b, i) => users.push({ id: 'k' + b.id, login: 'kitchen-' + b.id, n: 'مطبخ ' + b.n, role: 'kitch', pin: '50' + String(i + 1).padStart(2, '0'), branch: b.id }));
  return {
    v: 2,
    settings: { vat: 14, vatIncluded: true, service: 12, serviceOn: { dine: true, pickup: false, delivery: false }, tourism: 1, tourismOn: { dine: true, pickup: false, delivery: false }, depositPct: 50, nextNo: 1001 },
    branches, areas, users,
    off: {}, // items stopped per branch: { branchId: { itemId: true } }
    customers: [
      { phone: '01001234567', n: 'محمد سامي', addrs: [{ area: areas[5].id, text: '12 ش مصطفى النحاس، الدور 3' }], note: '' },
    ],
    orders: [], audit: [], drivers: seedDrivers(branches), menu: JSON.parse(JSON.stringify(MENU0)),
  };
}

/* ---------- storage: demo (this browser) or online (Supabase) ---------- */
const SB = window.SZ_CONFIG && window.SZ_CONFIG.url ? window.SZ_CONFIG : null;
const ONLINE = !!SB;
let S = ONLINE ? emptyState() : load();
function emptyState() { return { v: 2, settings: { vat: 14, vatIncluded: true, service: 0, serviceOn: {}, tourism: 0, tourismOn: {}, depositPct: 50 }, branches: [], areas: [], users: [], drivers: [], menu: { cats: [] }, off: {}, customers: [], orders: [], audit: [], shifts: [] }; }
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 2) { if (!s.drivers) s.drivers = seedDrivers(s.branches); if (!s.menu) s.menu = JSON.parse(JSON.stringify(MENU0)); if (!s.shifts) s.shifts = []; s.users.forEach(u => { if (!u.login) u.login = { u1: 'admin', u2: 'karim', u3: 'mona', u4: 'ahmed' }[u.id] || (u.role === 'cash' && u.id === 'c' + u.branch ? u.branch : u.role === 'kitch' && u.id === 'k' + u.branch ? 'kitchen-' + u.branch : 'user-' + String(u.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)); }); return s; } } catch (e) {} const s = seed(); s.shifts = s.shifts || []; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s; }
const bc = !ONLINE && 'BroadcastChannel' in window ? new BroadcastChannel('sz-pos') : null;
function save(evt) {
  if (ONLINE) { schedulePush(); return; }
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} bc && bc.postMessage(evt || 'sync');
  setTimeout(() => autoPrintKitchen(), 0);
}
function notifyNew(beforeN, beforeW) {
  const fresh = S.orders.filter(o => o.status === 'new' && !beforeN.has(o.id) && (!ME || !BR_ROLES.includes(ME.role) || o.branch === ME.branch));
  if (fresh.length && ME && (BR_ROLES.includes(ME.role) || ME.role === 'sup' || ME.role === 'admin')) { ding(); toast('وصل أوردر جديد #' + fresh.map(o => o.no || '…').join('، #')); }
  const freshW = S.orders.filter(o => o.status === 'web' && !beforeW.has(o.id));
  if (freshW.length && ME && !BR_ROLES.includes(ME.role)) { ding(); toast('أوردر جديد من الموقع #' + freshW.map(o => o.no || '…').join('، #')); }
}
const idsOf = st => new Set(S.orders.filter(o => o.status === st).map(o => o.id));
function notifyReady(beforeR) {
  if (!ME || ME.role === 'kitch') return;
  const r = S.orders.filter(o => o.status === 'ready' && !beforeR.has(o.id) && (ME.role !== 'cash' || o.branch === ME.branch) && (ME.role !== 'call' || o.type !== 'dine'));
  if (r.length) { ding(); toast('المطبخ: الأوردر #' + r.map(o => o.no || '…').join('، #') + ' جاهز' + (r.some(o => o.type === 'delivery') ? '، يخرج مع الطيار' : '')); }
}
function external(evt) {
  const n = idsOf('new'), w = idsOf('web'), rd = idsOf('ready');
  S = load(); notifyNew(n, w); notifyReady(rd); render(); autoPrintKitchen();
}
bc && (bc.onmessage = e => external(e.data));
window.addEventListener('storage', e => { if (e.key === KEY && !bc && !ONLINE) external(); });

/* online sync: pull changes every few seconds, push what changed here */
const DOCS = ['settings', 'branches', 'areas', 'drivers', 'menu', 'off'];
let TOKEN = null, REV = 0, SYNCED = null, pushT = null, pushing = null, pollT = null, NET_OK = true, AUDIT_Q = [];
async function rpc(fn, args) {
  const r = await fetch(SB.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) { const m = (j && (j.message || j.hint)) || ('HTTP ' + r.status); const e = new Error(m); e.code = m; e.detail = j && j.details; throw e; }
  return j;
}
function netState(ok) { if (ok === NET_OK) return; NET_OK = ok; const b = $('#net'); if (b) b.classList.toggle('hide', ok); if (!ok) toast('مفيش اتصال بالسيرفر. التعديلات هتتبعت أول ما النت يرجع.'); }
function snapshot() {
  SYNCED = { orders: new Map(S.orders.map(o => [o.id, JSON.stringify(o)])), customers: new Map(S.customers.map(c => [c.phone, JSON.stringify(c)])), docs: new Map([...DOCS, 'points'].map(k => [k, JSON.stringify(S[k])])), users: new Map(S.users.map(u => [u.id, JSON.stringify(u)])), shifts: new Map((S.shifts || []).map(x => [x.id, JSON.stringify(x)])) };
}
function diff() {
  const p = {}, ord = S.orders.filter(o => SYNCED.orders.get(o.id) !== JSON.stringify(o));
  if (ord.length) p.orders = ord;
  const cu = S.customers.filter(c => SYNCED.customers.get(c.phone) !== JSON.stringify(c)); if (cu.length) p.customers = cu;
  const docs = {}; DOCS.forEach(k => { if (SYNCED.docs.get(k) !== JSON.stringify(S[k])) docs[k] = S[k]; }); if (Object.keys(docs).length) p.docs = docs;
  const st = S.users.filter(u => SYNCED.users.get(u.id) !== JSON.stringify(u)); if (st.length) p.staff = st;
  const sh = (S.shifts || []).filter(x => SYNCED.shifts.get(x.id) !== JSON.stringify(x)); if (sh.length) p.shifts = sh;
  if (AUDIT_Q.length) p.audit = AUDIT_Q.slice();
  return Object.keys(p).length ? p : null;
}
function schedulePush() { clearTimeout(pushT); pushT = setTimeout(push, 120); }
const LOGIN_HINT = 'اليوزر من 3 حروف أو أكتر، إنجليزي صغير وأرقام من غير مسافات.', PASS_HINT = 'الباسورد 6 حروف أو أرقام على الأقل، إنجليزي ومن غير مسافات.';
const okLogin = t => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(t), okPass = t => /^[!-~]{6,40}$/.test(t), cleanLogin = t => toLatin(t || '').trim().toLowerCase();
async function push() {
  if (!TOKEN || !SYNCED) return;
  if (pushing) { await pushing; return schedulePush(); }
  const p = diff(); if (!p) return;
  if (ME && ME.role !== 'admin') delete p.staff;
  const sent = { orders: (p.orders || []).map(o => [o.id, JSON.stringify(o)]), customers: (p.customers || []).map(c => [c.phone, JSON.stringify(c)]), docs: Object.keys(p.docs || {}).map(k => [k, JSON.stringify(S[k])]), staff: (p.staff || []).map(u => u.id), shifts: (p.shifts || []).map(x => [x.id, JSON.stringify(x)]), audit: (p.audit || []).length };
  pushing = (async () => {
    try {
      const staffOut = (p.staff || []).map(u => ({ ...u }));
      const r = await rpc('sz_push', { p_token: TOKEN, p: { ...p, staff: staffOut.length ? staffOut : undefined } });
      netState(true);
      let renum = false;
      (r.orders || []).forEach(x => { const o = S.orders.find(o => o.id === x.id); if (o && o.no !== x.no) { o.no = x.no; renum = true; } });
      sent.orders.forEach(([id, js]) => { const o = S.orders.find(o => o.id === id); SYNCED.orders.set(id, o ? JSON.stringify(o) : js); });
      sent.customers.forEach(([k, js]) => SYNCED.customers.set(k, js));
      sent.shifts.forEach(([k, js]) => SYNCED.shifts.set(k, js));
      sent.docs.forEach(([k, js]) => SYNCED.docs.set(k, js));
      sent.staff.forEach(id => { const u = S.users.find(u => u.id === id); if (u) { delete u.pin; SYNCED.users.set(id, JSON.stringify(u)); } });
      AUDIT_Q.splice(0, sent.audit);
      if (renum) { render(); autoPrintKitchen(); }
    } catch (e) {
      if (e.code === 'no_session') return sessionEnded();
      if (e.code === 'pin_taken' || e.code === 'self_lock' || e.code === 'forbidden' || e.code === 'bad_pin' || e.code === 'bad_login' || e.code === 'login_taken') {
        toast({ pin_taken: 'الباسورد ده مستخدم لموظف تاني. اختار غيره.', login_taken: 'اليوزر ده مستخدم لموظف تاني. اختار غيره.', bad_login: LOGIN_HINT, self_lock: 'مينفعش تشيل صلاحية الأدمن من نفسك.', forbidden: 'معندكش صلاحية للتعديل ده.', bad_pin: PASS_HINT }[e.code]);
        (p.staff || []).forEach(u => { const old = SYNCED.users.get(u.id); const i = S.users.findIndex(x => x.id === u.id); if (old && i >= 0) S.users[i] = JSON.parse(old); else if (i >= 0) S.users.splice(i, 1); });
        DOCS.forEach(k => { if (p.docs && p.docs[k]) S[k] = JSON.parse(SYNCED.docs.get(k)); });
        (p.shifts || []).forEach(x => { const old = SYNCED.shifts.get(x.id), i = S.shifts.findIndex(y => y.id === x.id); if (old && i >= 0) S.shifts[i] = JSON.parse(old); else if (i >= 0) S.shifts.splice(i, 1); });
        render(); return;
      }
      netState(false); clearTimeout(pushT); pushT = setTimeout(push, 4000);
    } finally { pushing = null; }
  })();
  return pushing;
}
// Update records in place: open dialogs hold references to them, and a poll must not leave those edits on a detached copy.
function refill(t, v) { if (t === v) return; Object.keys(t).forEach(k => { delete t[k]; }); Object.assign(t, v); }
function mergePull(r, first) {
  const before = first ? '' : JSON.stringify([S.orders, S.users, S.customers, S.shifts, DOCS.map(k => S[k])]);
  const n = idsOf('new'), w = idsOf('web'), rd = idsOf('ready');
  Object.entries(r.docs || {}).forEach(([k, v]) => { const js = JSON.stringify(v), local = JSON.stringify(S[k]); if (!first && js === local) { SYNCED.docs.set(k, js); return; } if (first || local === SYNCED.docs.get(k)) { S[k] = v; SYNCED.docs.set(k, js); } });
  (r.staff || []).forEach(u => { const i = S.users.findIndex(x => x.id === u.id); const dirty = i >= 0 && SYNCED.users.get(u.id) !== JSON.stringify(S.users[i]); if (dirty && !first) return; if (i >= 0) refill(S.users[i], u); else S.users.push(u); SYNCED.users.set(u.id, JSON.stringify(u)); });
  (r.customers || []).forEach(c => { const i = S.customers.findIndex(x => x.phone === c.phone); const dirty = i >= 0 && SYNCED.customers.get(c.phone) !== JSON.stringify(S.customers[i]); if (dirty && !first) return; if (i >= 0) refill(S.customers[i], c); else S.customers.push(c); SYNCED.customers.set(c.phone, JSON.stringify(c)); });
  (r.orders || []).forEach(o => { const i = S.orders.findIndex(x => x.id === o.id); const dirty = i >= 0 && SYNCED.orders.get(o.id) !== JSON.stringify(S.orders[i]); if (dirty && !first) return; if (i >= 0) refill(S.orders[i], o); else S.orders.unshift(o); SYNCED.orders.set(o.id, JSON.stringify(o)); });
  (r.shifts || []).forEach(x => { const i = S.shifts.findIndex(y => y.id === x.id); const dirty = i >= 0 && SYNCED.shifts.get(x.id) !== JSON.stringify(S.shifts[i]); if (dirty && !first) return; if (i >= 0) refill(S.shifts[i], x); else S.shifts.push(x); SYNCED.shifts.set(x.id, JSON.stringify(x)); });
  if ((r.orders || []).length) S.orders.sort((a, b) => b.at - a.at);
  if ((r.audit || []).length) { const have = new Set(S.audit.map(a => a.k)); r.audit.forEach(a => { if (!have.has(a.k)) S.audit.push(a); }); S.audit.sort((a, b) => b.at - a.at); }
  if (r.me) { ME = S.users.find(u => u.id === r.me.id) || r.me; }
  REV = Math.max(REV, +r.rev || 0);
  if (!first) { notifyNew(n, w); notifyReady(rd); }
  const changed = first || JSON.stringify([S.orders, S.users, S.customers, S.shifts, DOCS.map(k => S[k])]) !== before;
  return changed;
}
async function pull(first) {
  try {
    const r = await rpc('sz_pull', { p_token: TOKEN, p_since: first ? 0 : Math.max(0, REV - 30) });
    netState(true);
    const ch = mergePull(r, first); autoPrintKitchen(first);
    if (ch && !document.querySelector('.mask') && !isTyping()) render();
    else if (!first) pendingRender = true;
  } catch (e) { if (e.code === 'no_session') return sessionEnded(); netState(false); if (first) throw e; }
}
let pendingRender = false;
function isTyping() { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && ['call', 'pos', 'admin', 'customers'].includes(VIEW); }
function startPolling() { clearInterval(pollT); pollT = setInterval(() => { if (TOKEN) pull(false).then(() => { if (pendingRender && !document.querySelector('.mask') && !isTyping()) { pendingRender = false; render(); } }); }, 4000); }
function sessionEnded() { TOKEN = null; try { localStorage.removeItem('sz-token'); } catch (e) {} clearInterval(pollT); ME = null; S = emptyState(); toast('اتعمل خروج. ادخل تاني باليوزر والباسورد.'); render(); }
async function onlineBoot() {
  try { TOKEN = localStorage.getItem('sz-token'); } catch (e) {}
  if (!TOKEN) return render();
  $('#app').innerHTML = '<div class="login"><div class="box"><div class="brand"><i></i>شرمب زون</div><p class="mut">بيحمّل البيانات...</p></div></div>';
  try { await startSession(null); } catch (e) { TOKEN = null; render(); }
}
async function startSession(me) {
  S = emptyState(); REV = 0; snapshot();
  await pull(true);
  ME = me ? (S.users.find(u => u.id === me.id) || me) : ME;
  if (!ME) throw new Error('no_me');
  VIEW = defaultView(); startPolling(); render();
}
window.addEventListener('beforeunload', e => { if (ONLINE && SYNCED && diff()) { push(); e.preventDefault(); e.returnValue = ''; } });

function ding() { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [0, .18, .36].forEach((d, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [880, 1175, 1568][i]; g.gain.setValueAtTime(.18, c.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d + .25); o.connect(g).connect(c.destination); o.start(c.currentTime + d); o.stop(c.currentTime + d + .3); }); } catch (e) {} }
let toastT; function toast(m) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); } t.textContent = m; t.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), 3200); }

const br = id => S.branches.find(b => b.id === id) || { n: '—' };
const area = id => S.areas.find(a => a.id === id);
const user = id => S.users.find(u => u.id === id) || { n: id === null ? 'الموقع' : '—' };
const cust = phone => S.customers.find(c => c.phone === phone);
const isNewCustomer = phone => !S.orders.some(o => o.cust && o.cust.phone === phone && o.status === 'done');
function audit(action, o, details, by) { const a = { k: uid(), at: now(), user: (by || ME).id, action, order: o ? o.no : null, oid: o ? o.id : null, branch: o ? o.branch : (ME && ME.branch) || null, details }; S.audit.unshift(a); if (ONLINE) AUDIT_Q.push(a); if (S.audit.length > 3000) S.audit.length = 3000; }
function log(o, txt, by) { (o.log = o.log || []).push({ at: now(), by: (by || ME).id, txt }); }

/* ---------- money ---------- */
function calc(o) {
  const st = S.settings, r2 = n => Math.round(n * 100) / 100;
  const sub = o.lines.reduce((s, l) => s + l.p * l.q, 0);
  let disc = 0;
  if (o.disc) disc = o.disc.kind === 'pct' ? r2(sub * o.disc.val / 100) : Math.min(o.disc.val, sub);
  const base = sub - disc;
  const net = st.vatIncluded ? base / (1 + st.vat / 100) : base; // value before any tax
  const service = st.service && st.serviceOn[o.type] && !o.noService ? r2(net * st.service / 100) : 0;
  const tourism = st.tourism && st.tourismOn[o.type] && !o.noTax ? r2(net * st.tourism / 100) : 0;
  const vat = o.noTax ? 0 : r2((net + service) * st.vat / 100);
  const fee = o.type === 'delivery' ? (+o.fee || 0) : 0;
  const total = r2(net + service + tourism + vat + fee);
  const deposit = o.hold ? (+o.hold.paid || 0) : 0;
  return { sub, disc, net: r2(net), service, tourism, vat, tax: r2(vat + tourism), fee, total, deposit, due: Math.max(0, r2(total - deposit)) };
}

/* ---------- session ---------- */
let ME = null, VIEW = null;
const sess = ONLINE ? null : sessionStorage.getItem('sz-me'); if (sess) ME = S.users.find(u => u.id === sess) || null;
async function login(usr, pin) {
  usr = cleanLogin(usr); pin = toLatin(pin || '').trim();
  if (ONLINE) {
    const msg = t => { const el = $('#err'); if (el) el.textContent = t; };
    let args = { p_user: usr, p_pass: pin };
    for (let tries = 0; tries < 2; tries++) {
      try { const r = await rpc('sz_signin', args); TOKEN = r.token; try { localStorage.setItem('sz-token', TOKEN); } catch (e) {} await startSession(r.me); audit('دخول', null, ''); save(); return true; }
      catch (e) {
        if (e.code === 'need_location' && tries === 0) {
          msg('بيحدد مكانك عشان يتأكد إنك في الفرع...');
          try { const c = await getPos(); args = { p_user: usr, p_pass: pin, p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy }; continue; }
          catch (g) { return loginErr(g.code === 1 ? 'لازم تسمح للبرنامج يعرف الموقع عشان تدخل من الفرع. دوس على علامة القفل جنب العنوان واختار Allow للموقع، وجرب تاني.' : 'مقدرناش نحدد مكان الجهاز. اتأكد إن الواي فاي أو اللوكيشن شغال وجرب تاني.'); }
        }
        if (e.code === 'far') return loginErr(`إنت مش في الفرع (الجهاز بعيد عن الفرع حوالي ${fmtDist(+e.detail)}). الدخول بيوزر الفرع من الفرع بس.`);
        if (e.code === 'branch_no_location') return loginErr('موقع الفرع لسه متحددش. الأدمن يحدده من الإعدادات > المناطق والفروع.');
        if (e.code === 'too_many') return loginErr('اليوزر ده اتقفل 10 دقايق عشان الباسورد اتكتب غلط كتير. باقي الموظفين يقدروا يدخلوا عادي.');
        if (e.code !== 'bad_pin') return loginErr('مفيش اتصال بالسيرفر.');
        return false;
      }
    }
    return false;
  }
  const u = S.users.find(u => u.login === usr && u.pin === pin && !u.off); if (!u) return false;
  if (BR_ROLES.includes(u.role) && S.settings.geoLock) {
    const b = br(u.branch); if (typeof b.lat !== 'number') return loginErr('موقع الفرع لسه متحددش. الأدمن يحدده من الإعدادات > المناطق والفروع.');
    let c; try { $('#err').textContent = 'بيحدد مكانك عشان يتأكد إنك في الفرع...'; c = await getPos(); } catch (g) { return loginErr(g.code === 1 ? 'لازم تسمح للبرنامج يعرف الموقع عشان تدخل من الفرع.' : 'مقدرناش نحدد مكان الجهاز.'); }
    const d = distM({ lat: c.latitude, lng: c.longitude }, b); if (d > (b.r || 150) + Math.min(c.accuracy || 0, 300)) return loginErr(`إنت مش في الفرع (الجهاز بعيد عن الفرع حوالي ${fmtDist(d)}). الدخول بيوزر الفرع من الفرع بس.`);
  }
  ME = u; sessionStorage.setItem('sz-me', u.id); VIEW = defaultView(); audit('دخول', null, ''); save(); render(); return true; }
function loginErr(t) { const el = $('#err'); if (el) { el.textContent = t; el.dataset.keep = '1'; } return 'shown'; }
function getPos() { return new Promise((ok, no) => { if (!navigator.geolocation) return no({ code: 2 }); navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }); }); }
function fmtDist(m) { return !isFinite(m) ? '' : m >= 1000 ? (Math.round(m / 100) / 10) + ' كم' : Math.round(m) + ' متر'; }
function distM(a, b) { const R = 6371000, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng); return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2)); }
function parseLatLng(t) { t = (t || '').trim(); const m = t.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || t.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/^(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)$/); if (!m) return null; const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null; }
function logout() { if (ONLINE) { push().finally(() => { if (TOKEN) rpc('sz_logout', { p_token: TOKEN }).catch(() => {}); TOKEN = null; try { localStorage.removeItem('sz-token'); } catch (e) {} clearInterval(pollT); ME = null; S = emptyState(); render(); }); return; } ME = null; sessionStorage.removeItem('sz-me'); render(); }
function defaultView() { return { call: 'call', cash: 'branch', kitch: 'kitchen', sup: 'live', admin: 'live' }[ME.role]; }
function views() {
  const r = ME.role;
  const v = [];
  if (r === 'kitch') return [['kitchen', 'شاشة المطبخ'], ['stock', 'الأصناف الواقفة']];
  if (r === 'call' || r === 'sup' || r === 'admin') v.push(['call', 'أوردر تليفون']);
  if (r === 'call' || r === 'sup' || r === 'admin') v.push(['web', 'أوردرات الموقع'], ['holds', 'الهولد'], ['track', 'متابعة الأوردرات']);
  if (r === 'cash') v.push(['branch', 'أوردرات الفرع'], ['pos', 'فاتورة جديدة'], ['tables', 'الترابيزات']);
  if (r === 'sup' || r === 'admin') v.push(['live', 'كل الأوردرات'], ['pos', 'فاتورة جديدة'], ['tables', 'الترابيزات']);
  if (r === 'cash') v.push(['kitchen', 'شاشة المطبخ'], ['stock', 'الأصناف الواقفة'], ['shift', 'الوردية']);
  if (r === 'sup' || r === 'admin') v.push(['kitchen', 'شاشة المطبخ'], ['shift', 'الورديات']);
  v.push(['history', 'سجل الأوردرات']);
  if (r !== 'call') v.push(['reports', 'التقارير']);
  if (r === 'sup' || r === 'admin') v.push(['audit', 'سجل الموافقات']);
  if (r === 'call' || r === 'sup' || r === 'admin') v.push(['customers', 'العملاء']);
  if (r === 'sup' || r === 'admin') v.push(['admin', 'الإعدادات']);
  return v;
}

/* ---------- supervisor gate ---------- */
function needSup(what, cb) {
  if (ME.role === 'sup' || ME.role === 'admin') return cb(ME);
  modal(`<h2>موافقة المشرف <button class="btn sm" data-x>✕</button></h2>
    <p class="mut sm">${esc(what)} محتاجة موافقة مشرف. خلي المشرف يكتب الباسورد بتاعه.</p>
    <label>باسورد المشرف</label><input id="spin" type="password" dir="ltr" autocomplete="new-password">
    <p id="serr" class="sm" style="color:var(--bad)"></p>
    <div class="row"><button class="btn p grow" id="sok">موافقة</button></div>`, m => {
    const go = async () => { const pin = toLatin($('#spin', m).value).trim(); let u = null; if (ONLINE) { try { u = await rpc('sz_check_sup', { p_token: TOKEN, p_pin: pin }); } catch (e) { $('#serr', m).textContent = e.code === 'too_many' ? 'محاولات كتير غلط. استنى 10 دقايق وجرب تاني.' : 'مفيش اتصال بالسيرفر.'; return; } if (u) u = S.users.find(x => x.id === u.id) || u; } else u = S.users.find(u => u.pin === pin && (u.role === 'sup' || u.role === 'admin') && !u.off); if (!u) { $('#serr', m).textContent = 'الباسورد ده مش لمشرف.'; return; } close(); cb(u); };
    $('#sok', m).onclick = go; $('#spin', m).onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#spin', m).focus(), 30);
  });
}
let closeFn = null, SHIFT_ASKED = false;
function modal(html, init) {
  close();
  const mk = document.createElement('div'); mk.className = 'mask'; mk.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(mk);
  mk.addEventListener('click', e => { if (e.target === mk || e.target.closest('[data-x]')) close(); });
  closeFn = () => mk.remove();
  init && init(mk);
  return mk;
}
function ask(title, val, cb, ph = '') {
  modal(`<h2>${esc(title)} <button class="btn sm" data-x>✕</button></h2><input id="askv" value="${esc(val || '')}" placeholder="${esc(ph)}"><div class="row" style="margin-top:12px"><button class="btn" data-x>رجوع</button><button class="btn p grow" id="askok">تمام</button></div>`, m => {
    const go = () => { const v = $('#askv', m).value.trim(); close(); cb(v); };
    $('#askok', m).onclick = go; $('#askv', m).onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#askv', m).focus(), 30);
  });
}
function sure(msg, cb) {
  modal(`<h2>${esc(msg)}</h2><div class="row" style="margin-top:12px"><button class="btn" data-x>لا</button><button class="btn bad grow" id="yes">أيوه</button></div>`, m => { $('#yes', m).onclick = () => { close(); cb(); }; });
}
function close() { closeFn && closeFn(); closeFn = null; }

/* ---------- keyboard: numbers work from the physical keyboard too ---------- */
// Arabic keyboard layouts type ٠١٢٣٤٥٦٧٨٩ (or ۰۱۲…); number fields and PINs need 0-9, so convert as they are typed.
const toLatin = t => String(t).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/٫/g, '.');
const numField = el => el && el.tagName === 'INPUT' && /^(numeric|decimal|tel)$/.test(el.inputMode || el.getAttribute('inputmode') || '');
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox';
  const latin = e.key.length === 1 ? toLatin(e.key) : e.key;
  if (typing) {
    if (numField(a) && latin !== e.key) { e.preventDefault(); a.setRangeText(latin, a.selectionStart, a.selectionEnd, 'end'); a.dispatchEvent(new Event('input', { bubbles: true })); }
    return;
  }
  // nothing focused (e.g. after tapping the on-screen keypad): send digits, Backspace and Enter to the supervisor's password box
  const pin = document.querySelector('.mask #spin') ;
  if (!pin) return;
  if (/^[0-9]$/.test(latin) || e.key === 'Backspace' || e.key === 'Enter') {
    e.preventDefault(); pin.focus();
    if (e.key === 'Enter') { pin.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return; }
    if (e.key === 'Backspace') pin.value = pin.value.slice(0, -1); else pin.value += latin;
    pin.dispatchEvent(new Event('input', { bubbles: true }));
  }
}, true);
document.addEventListener('input', e => { const a = e.target; if (numField(a) && /[٠-٩۰-۹٫]/.test(a.value)) a.value = toLatin(a.value); }, true);
/* ---------- render ---------- */
function render() {
  const app = $('#app');
  if (!ME) { MDRAFT = null; SHIFT_ASKED = false; AP_INIT = false; return renderLogin(app); }
  if (!VIEW || !views().some(v => v[0] === VIEW)) VIEW = defaultView();
  const cnt = {
    holds: S.orders.filter(o => o.status === 'hold').length,
    web: S.orders.filter(o => o.status === 'web').length,
    branch: S.orders.filter(o => o.branch === ME.branch && o.status === 'new').length,
    live: S.orders.filter(o => o.status === 'new').length,
    kitchen: S.orders.filter(o => o.branch === (ME.branch || KB) && o.status === 'new').length,
    tables: S.orders.filter(o => o.branch === (ME.branch || KB) && o.type === 'dine' && !['done', 'cancel'].includes(o.status)).length,
  };
  const keepScroll = window.scrollY;
  app.innerHTML = `<div class="top"><div class="brand"><i></i>شرمب زون</div>
    <div class="tabs">${views().map(([k, n]) => `<button class="btn ${k === VIEW ? 'on' : ''}" data-v="${k}">${n}${cnt[k] ? `<span class="badge">${cnt[k]}</span>` : ''}</button>`).join('')}</div>
    <span id="net" class="pill ${NET_OK ? 'hide' : ''}" style="color:var(--bad);border-color:var(--bad)">⚠ مفيش اتصال</span><div class="who">${ME.role === 'cash' ? (myShift() ? '<span class="pill" style="color:var(--ok)">الوردية مفتوحة</span>' : '<button class="btn sm bad" id="shq">افتح الوردية</button>') : ''}<button class="btn sm" id="prset" title="إعدادات الطباعة">🖨</button><span class="pill">${ROLES[ME.role]}${ME.branch ? ' · فرع ' + esc(br(ME.branch).n) : ''}</span><b>${esc(ME.n)}</b><button class="btn sm" id="out">خروج</button></div></div><main id="main"></main>`;
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { VIEW = b.dataset.v; render(); scrollTo(0, 0); });
  $('#out').onclick = logout; $('#prset').onclick = printSettings; if ($('#shq')) $('#shq').onclick = () => openShiftDialog();
  const m = $('#main');
  ({ web: vWeb, track: vTrack, customers: vCustomers, call: vCall, holds: vHolds, branch: vBranch, live: vLive, pos: vPos, history: vHistory, reports: vReports, audit: vAudit, admin: vAdmin, stock: vStock, kitchen: vKitchen, tables: vTables, shift: vShift })[VIEW](m);
  window.scrollTo(0, keepScroll);
  if (ME.role === 'cash' && !SHIFT_ASKED && !myShift() && !document.querySelector('.mask')) { SHIFT_ASKED = true; setTimeout(() => { if (ME && !myShift() && !document.querySelector('.mask')) openShiftDialog(); }, 50); }
}

function renderLogin(app) {
  let last = ''; try { last = localStorage.getItem('sz-user') || ''; } catch (e) {}
  app.innerHTML = `<div class="login"><form class="box" id="lf">
    <div class="brand"><i></i>شرمب زون <span class="mut sm" style="font-weight:400">سيستم الكول سنتر والفروع</span></div>
    <label for="usr" style="margin-top:18px">اليوزر</label>
    <input id="usr" name="username" dir="ltr" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(last)}">
    <label for="pin">الباسورد</label>
    <input id="pin" name="password" type="password" dir="ltr" autocomplete="current-password">
    <p id="err" class="sm" role="alert" style="color:var(--bad);min-height:20px;margin:8px 0"></p>
    <button class="btn p" id="lgo" style="width:100%;padding:12px;font-size:17px">دخول</button>
    ${ONLINE ? '<p class="sm mut" style="margin:14px 0 0">الباسورد هو الرقم السري بتاعك، لو الأدمن ماغيرهوش. ولو مش عارف اليوزر بتاعك اسأل الأدمن.</p>' : `<div class="demo"><b>نسخة تجربة</b>، اليوزر والباسورد:<br>أدمن admin / 1111 · مشرف karim / 2222 · كول سنتر mona / 3333 أو ahmed / 3334<br>كاشير: شيراتون sher / 4001 · مدينة نصر nasr / 4002 · التجمع tag / 4003 · زايد zayed / 4004 · الساحل 1 sahel1 / 4005 · الساحل 2 sahel2 / 4006<br>افتح الكول سنتر في تاب والكاشير في تاب تاني وشوف الأوردر بيوصل.</div>`}
  </form></div>`;
  const u = $('#usr'), inp = $('#pin'), b = $('#lgo'); let busy = false;
  $('#lf').onsubmit = async e => {
    e.preventDefault(); if (busy) return; $('#err').textContent = '';
    if (!u.value.trim()) { $('#err').textContent = 'اكتب اليوزر بتاعك.'; return u.focus(); }
    if (!inp.value) { $('#err').textContent = 'اكتب الباسورد.'; return inp.focus(); }
    busy = b.disabled = true; const name = cleanLogin(u.value);
    try {
      const ok = await login(name, inp.value);
      if (ok === true) { try { localStorage.setItem('sz-user', name); } catch (x) {} return; }
      if (!$('#err')) return;
      if (ok !== 'shown') $('#err').textContent = 'اليوزر أو الباسورد غلط، أو اليوزر موقوف.';
      inp.value = ''; inp.focus();
    } finally { busy = b.disabled = false; }
  };
  (last ? inp : u).focus();
}

/* ---------- menu + cart widget (shared by call center and POS) ---------- */
function isOff(branch, itemId) { return !!(branch && S.off[branch] && S.off[branch][itemId]); }
/* item options ("إضافات"): set per section (c.x) and per item (i.x) as [{n, p}] */
const parseMods = t => String(t || '').split(/[،,\n]/).map(x => toLatin(x).trim()).filter(Boolean).map(x => { const m = x.match(/^(.*?)\s*\+\s*(\d+(?:\.\d+)?)\s*(?:ج|جنيه)?$/); return m ? { n: m[1].trim(), p: +m[2] } : { n: x, p: 0 }; }).filter(x => x.n).slice(0, 30);
const modsStr = a => (a || []).map(x => x.n + (x.p ? ' +' + x.p : '')).join('، ');
const modsOf = (c, i) => [...((c && c.x) || []), ...((i && i.x) || [])];
const modNames = l => (l.m || []).map(x => x.n).join('، ');
const modTxt = l => (l.m || []).map(x => x.n + (x.p ? ' +' + money(x.p) : '')).join('، ');
const lnName = l => esc(l.n) + (l.l ? ' (' + esc(l.l) + ')' : '');
function addLine(draft, c, i, k, mods, note) {
  mods = mods || [];
  const key = i.id + ':' + k + (mods.length ? ':' + mods.map(x => x.n).join('|') : '') + (note ? ':' + note : ''), ex = draft.lines.find(l => l.key === key && !(l.note && !note));
  if (ex) { ex.q++; return; }
  const l = { key, id: i.id, n: i.n, l: (i.p.filter(p => +p > 0).length > 1 && c.vl[k]) || '', p: +i.p[k] + mods.reduce((s, x) => s + x.p, 0), q: 1 };
  if (mods.length) { l.m = mods.map(x => ({ n: x.n, p: x.p })); l.bp = +i.p[k]; }
  if (note) l.note = note;
  draft.lines.push(l);
}
// add an item; if it has options, ask which ones first (in a small window over whatever is open)
function chooseAdd(draft, c, i, k, onChange) {
  const ms = modsOf(c, i);
  if (!ms.length) { addLine(draft, c, i, k); onChange(); return; }
  const mk = document.createElement('div'); mk.className = 'mask sub';
  const sz = i.p.filter(p => +p > 0).length > 1 && c.vl[k] ? ' · ' + esc(c.vl[k]) : '';
  mk.innerHTML = `<div class="modal"><h2>${esc(i.n)}${sz} <button class="btn sm" data-mx>✕</button></h2><p class="sm mut">اختار الإضافات (اختياري)</p>
    <div class="mods">${ms.map((x, j) => `<label class="mod"><input type="checkbox" data-mj="${j}" style="width:auto"><span class="grow">${esc(x.n)}</span>${x.p ? '<b class="num">+' + money(x.p) + '</b>' : ''}</label>`).join('')}</div>
    <label>ملاحظة خاصة <span class="mut sm">(لو العميل عايز حاجة مش موجودة)</span></label><input data-mnote maxlength="100" placeholder="مثلاً: الصوص على جنب">
    <div class="row" style="margin-top:12px"><button class="btn" data-plain>من غير إضافات</button><button class="btn p grow" data-ok>أضف</button></div></div>`;
  document.body.appendChild(mk);
  const done = sel => { const nt = mk.querySelector('[data-mnote]').value.trim().slice(0, 100); mk.remove(); if (sel) { addLine(draft, c, i, k, sel, nt); onChange(); } };
  mk.addEventListener('click', e => { if (e.target === mk || e.target.closest('[data-mx]')) done(null); });
  mk.querySelector('[data-plain]').onclick = () => done([]);
  mk.querySelector('[data-ok]').onclick = () => done(ms.filter((x, j) => mk.querySelector(`[data-mj="${j}"]`).checked));
}
const findItem = id => { for (const c of M().cats) { const i = c.items.find(i => i.id === id); if (i) return [c, i]; } return [null, null]; };
function itemInfo(id, draft, onChange) {
  const [c, i] = findItem(id); if (!i) return;
  const prices = i.p.map((p, k) => [p, k]).filter(([p]) => +p > 0), off = isOff(draft && draft.branch, i.id) || i.off;
  modal(`<h2>${esc(i.n)} <button class="btn sm" data-x>✕</button></h2>
    <div class="sm mut">${esc(c.n)}</div>${i.ph ? `<img src="${esc(photoUrl(i))}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px;margin-top:10px">` : ''}
    <h3 style="margin-top:12px">المكونات</h3>
    <div style="line-height:1.9">${i.d ? esc(i.d).split(/\s*[+،,]\s*/).map(x => `<span class="pill" style="margin:2px;font-weight:400">${x}</span>`).join('') : '<span class="mut">مفيش مكونات متسجلة للصنف ده. ضيفها من الإعدادات ← المنيو.</span>'}</div>
    ${off ? '<p style="color:var(--bad)">الصنف ده واقف دلوقتي.</p>' : draft ? `<div class="row w" style="margin-top:14px">${prices.map(([p, k]) => `<button class="btn p grow" data-ik="${k}">أضف ${prices.length > 1 && c.vl[k] ? esc(c.vl[k]) + ' · ' : ''}${money(p)} ج</button>`).join('')}</div>` : ''}`, m => {
    m.querySelectorAll('[data-ik]').forEach(b => b.onclick = () => { close(); chooseAdd(draft, c, i, +b.dataset.ik, () => { onChange(); toast('اتضاف ' + i.n); }); });
  });
}
function menuWidget(el, draft, onChange) {
  let q = '';
  const draw = () => {
    const cats = M().cats; if (!cats.length) { el.innerHTML = '<p class="mut">المنيو فاضي.</p>'; return; }
    let cat = cats.some(c => c.id === draft._cat) ? draft._cat : cats[0].id;
    const items = q ? cats.flatMap(c => c.items.map(i => [c, i])).filter(([c, i]) => i.n.includes(q) || (i.d || '').includes(q)) : cats.find(c => c.id === cat).items.map(i => [cats.find(c => c.id === cat), i]);
    el.innerHTML = `<div class="row" style="margin-bottom:8px"><input id="msq" placeholder="ابحث عن صنف أو مكوّن..." value="${esc(q)}"></div>
      <div class="cats">${cats.map(c => `<button class="btn sm ${c.id === cat && !q ? 'on' : ''}" data-c="${c.id}">${esc(c.n)}</button>`).join('')}</div>
      <div class="items">${items.map(([c, i]) => {
        const off = isOff(draft.branch, i.id) || i.off;
        const prices = i.p.map((p, k) => [p, k]).filter(([p]) => +p > 0);
        return `<div class="it ${off ? 'off' : ''}">${i.ph ? `<img class="iph" src="${esc(photoUrl(i))}" alt="" loading="lazy" data-info="${esc(i.id)}">` : ''}<div class="n" data-info="${esc(i.id)}" title="اضغط تشوف المكونات">${esc(i.n)} <span class="mut" style="font-weight:400">ⓘ</span></div>${i.d ? `<div class="sm mut" data-info="${esc(i.id)}" style="line-height:1.5;max-height:3em;overflow:hidden">${esc(i.d)}</div>` : ''}${off ? '<span class="sm" style="color:var(--bad)">واقف</span>' : ''}
          <div class="pr">${prices.map(([p, k]) => `<button class="btn" data-add="${esc(i.id)}" data-k="${k}">${prices.length > 1 && c.vl[k] ? esc(c.vl[k]) + ' ' : ''}${money(p)}</button>`).join('')}</div></div>`;
      }).join('') || '<p class="mut">مفيش أصناف بالاسم ده.</p>'}</div>`;
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { draft._cat = b.dataset.c; q = ''; draw(); });
    el.querySelectorAll('[data-info]').forEach(b => b.onclick = () => itemInfo(b.dataset.info, draft, onChange));
    el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const [c, i] = findItem(b.dataset.add); chooseAdd(draft, c, i, +b.dataset.k, onChange); });
    const s = $('#msq', el); s.oninput = () => { q = s.value.trim(); const pos = s.selectionStart; draw(); const n = $('#msq', el); n.focus(); n.setSelectionRange(pos, pos); };
  };
  draw();
  return draw;
}
function cartLines(draft, onChange) {
  if (!draft.lines.length) return '<p class="mut sm">السلة فاضية. اختار أصناف من المنيو.</p>';
  const tk = uid();
  setTimeout(() => {
    document.querySelectorAll(`[data-tk="${tk}"][data-q]`).forEach(b => b.onclick = () => { const l = draft.lines[+b.dataset.i]; l.q += +b.dataset.q; if (l.q <= 0) draft.lines.splice(+b.dataset.i, 1); onChange(); });
    document.querySelectorAll(`[data-tk="${tk}"][data-lnote]`).forEach(e => e.oninput = () => { const l = draft.lines[+e.dataset.lnote]; if (l) { const v = e.value.slice(0, 100); if (v.trim()) l.note = v; else delete l.note; } });
  });
  return draft.lines.map((l, i) => `<div class="ln"><div><div class="b sm">${esc(l.n)}${l.l ? ' <span class="mut">(' + esc(l.l) + ')</span>' : ''}</div>${l.m ? '<div class="sm modl">+ ' + esc(modTxt(l)) + '</div>' : ''}
    <div class="sm mut">${money(l.p)} × ${l.q} = <b style="color:var(--txt)">${money(l.p * l.q)}</b></div>
    <input class="lnote" data-tk="${tk}" data-lnote="${i}" maxlength="100" value="${esc(l.note || '')}" placeholder="✎ ملاحظة على الصنف (مثلاً: من غير بصل، مستوي زيادة)"></div>
    <div class="qty"><button class="btn" data-tk="${tk}" data-q="-1" data-i="${i}">−</button><b class="num">${l.q}</b><button class="btn" data-tk="${tk}" data-q="1" data-i="${i}">+</button></div><div></div></div>`).join('');
}
function totalsHtml(o) {
  const c = calc(o);
  return `<div class="tot">
    <div class="row"><span>المجموع</span><b class="num">${money(c.sub)}</b></div>
    ${c.disc ? `<div class="row" style="color:var(--ok)"><span>خصم ${o.disc.kind === 'pct' ? o.disc.val + '%' : ''} <span class="sm mut">(${o.disc.pts ? o.disc.pts + ' نقطة من رصيده' : 'موافقة ' + esc(user(o.disc.by).n)})</span></span><b class="num">− ${money(c.disc)}</b></div>` : ''}
    ${S.settings.vatIncluded && !o.noTax && !c.service && !c.tourism ? '' : `<div class="row sm mut"><span>قبل الضرايب</span><span class="num">${money(c.net)}</span></div>`}
    ${c.service ? `<div class="row"><span>خدمة ${S.settings.service}%</span><b class="num">${money(c.service)}</b></div>` : ''}
    ${o.noService ? `<div class="row sm" style="color:var(--ok)"><span>من غير خدمة (موافقة ${esc(user(o.noService.by).n)})</span><span></span></div>` : ''}
    ${c.tourism ? `<div class="row"><span>ضريبة سياحة ${S.settings.tourism}%</span><b class="num">${money(c.tourism)}</b></div>` : ''}
    ${o.noTax ? `<div class="row sm" style="color:var(--ok)"><span>من غير ضرايب (موافقة ${esc(user(o.noTax.by).n)})</span><span></span></div>` : `<div class="row ${S.settings.vatIncluded && !c.service && !c.tourism ? 'sm mut' : ''}"><span>${S.settings.vatIncluded && !c.service && !c.tourism ? 'منها ' : ''}قيمة مضافة ${S.settings.vat}%</span><b class="num">${money(c.vat)}</b></div>`}
    ${c.fee ? `<div class="row"><span>توصيل</span><b class="num">${money(c.fee)}</b></div>` : ''}
    <div class="row"><span class="b">الإجمالي</span><span class="big num">${money(c.total)}</span></div>
    ${c.deposit ? `<div class="row"><span>مدفوع مقدم</span><b class="num">− ${money(c.deposit)}</b></div><div class="row"><span class="b">الباقي عند الاستلام</span><b class="num" style="color:var(--coral)">${money(c.due)}</b></div>` : ''}
  </div>`;
}
function adjustButtons(o, after) {
  return { html: `<div class="row w" style="margin-top:8px"><button class="btn sm" data-adj="disc">${o.disc ? 'تعديل الخصم' : 'خصم'}</button><button class="btn sm" data-adj="tax">${o.noTax ? 'رجّع الضرايب' : 'شيل الضرايب'}</button>${S.settings.service && S.settings.serviceOn[o.type] ? `<button class="btn sm" data-adj="svc">${o.noService ? 'رجّع الخدمة' : 'شيل الخدمة'}</button>` : ''}${pointsOn() ? `<button class="btn sm" data-adj="pts">${o.disc && o.disc.pts ? 'شيل خصم النقاط' : 'استخدم النقاط'}</button>` : ''}</div>`,
    bind(root) {
      root.querySelectorAll('[data-adj]').forEach(b => b.onclick = () => {
        if (b.dataset.adj === 'tax') {
          if (o.noTax) { o.noTax = null; after(); return; }
          needSup('شيل الضرايب', sup => { o.noTax = { by: sup.id, at: now() }; o._approvals = (o._approvals || []).concat([['شيل الضرايب', sup.id, '']]); after(); });
        } else if (b.dataset.adj === 'svc') {
          if (o.noService) { o.noService = null; after(); return; }
          needSup('شيل الخدمة', sup => { o.noService = { by: sup.id, at: now() }; o._approvals = (o._approvals || []).concat([['شيل الخدمة', sup.id, '']]); after(); });
        } else if (b.dataset.adj === 'pts') pointsDialog(o, after);
        else discountDialog(o, after);
      });
    } };
}
/* customer points: rules and balances live on the server (company system > نقاط العملاء); a customer's own points need no supervisor */
const pointsOn = () => ONLINE && S.points && S.points.on;
const phoneOf = o => normPhone(o.cust ? o.cust.phone : o.phone || '');
const ptsStale = d => !!(d.disc && d.disc.pts && d.disc.ph !== phoneOf(d));
async function pointsDialog(o, after) {
  if (o.disc && o.disc.pts) { o.disc = null; return after(); }
  if (o.disc) return toast('الفاتورة عليها خصم. النقاط مش بتتجمع مع خصم تاني.');
  const ph = phoneOf(o); if (!/^01[0125]\d{8}$/.test(ph)) return toast('اكتب موبايل العميل الأول.');
  let r; try { r = await rpc('sz_pts', { p_token: TOKEN, p_phone: ph }); } catch (e) { return e.code === 'no_session' ? sessionEnded() : toast('مفيش اتصال بالسيرفر. جرّب تاني.'); }
  if (!r.on) return toast('نظام النقاط موقوف.');
  if (r.bal < r.min) return toast(`العميل معاه ${Math.max(0, r.bal)} نقطة. لازم يوصل ${r.min} عشان يستخدمهم.`);
  const max = Math.min(r.bal, Math.floor(calc(o).sub / r.val + 1e-6)); if (max < 1) return toast('الفاتورة صغيرة على استخدام النقاط.');
  modal(`<h2>نقاط العميل <button class="btn sm" data-x>✕</button></h2>
    <p>معاه <b class="num">${r.bal}</b> نقطة بـ <b class="num">${money(r.bal * r.val)}</b> ج.</p>
    <label>هيستخدم كام نقطة (لحد ${max})</label><input id="ptn" type="text" inputmode="numeric" value="${max}"><p class="sm" id="ptv"></p>
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="ptk">اخصم من الفاتورة</button></div>`, m => {
    const n = () => Math.floor(+toLatin($('#ptn', m).value)), show = () => { $('#ptv', m).textContent = n() > 0 ? 'خصم ' + money(n() * r.val) + ' ج' : ''; };
    $('#ptn', m).oninput = show; show();
    $('#ptk', m).onclick = () => { const k = n(); if (!(k >= 1 && k <= max)) return toast('اكتب رقم من 1 لحد ' + max + '.'); if (o.disc) { close(); return toast('الفاتورة عليها خصم. النقاط مش بتتجمع مع خصم تاني.'); }
      o.disc = { kind: 'amt', val: Math.round(k * r.val * 100) / 100, reason: 'نقاط العميل (' + k + ')', by: ME.id, at: now(), pts: k, ph }; close(); after(); };
  });
}
function discountDialog(o, after) {
  modal(`<h2>خصم على الفاتورة <button class="btn sm" data-x>✕</button></h2>
    <div class="seg" id="dk"><button data-k="pct" class="on">نسبة %</button><button data-k="amt">مبلغ ثابت</button></div>
    <label>القيمة</label><input id="dv" type="text" inputmode="decimal" min="0" value="${o.disc ? o.disc.val : ''}">
    <label>السبب</label><input id="dr" placeholder="مثلاً: عميل دايم، تأخير في الأوردر..." value="${esc(o.disc ? o.disc.reason : '')}">
    <div class="row" style="margin-top:12px">${o.disc ? '<button class="btn bad" id="drm">شيل الخصم</button>' : ''}<button class="btn p grow" id="dok">طلب موافقة المشرف</button></div>`, m => {
    let k = o.disc ? o.disc.kind : 'pct';
    const seg = () => m.querySelectorAll('#dk button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); seg();
    m.querySelectorAll('#dk button').forEach(b => b.onclick = () => { k = b.dataset.k; seg(); });
    if ($('#drm', m)) $('#drm', m).onclick = () => { o.disc = null; close(); after(); };
    $('#dok', m).onclick = () => {
      const v = +$('#dv', m).value, r = $('#dr', m).value.trim();
      if (!(v > 0) || (k === 'pct' && v > 100)) return toast('اكتب قيمة خصم صح.');
      if (!r) return toast('اكتب سبب الخصم.');
      close();
      needSup('خصم ' + (k === 'pct' ? v + '%' : money(v) + ' جنيه'), sup => { o.disc = { kind: k, val: v, reason: r, by: sup.id, at: now() }; o._approvals = (o._approvals || []).concat([['خصم', sup.id, (k === 'pct' ? v + '%' : money(v) + ' ج') + ' · ' + r]]); after(); });
    };
  });
}
function flushApprovals(o) { if (o.disc && o.disc.pts && !o.disc.log) { o.disc.log = 1; audit('استخدام نقاط', o, o.disc.pts + ' نقطة = ' + money(o.disc.val) + ' ج'); } (o._approvals || []).forEach(([a, by, d]) => audit(a, o, d + ' · طلب ' + ME.n, user(by))); delete o._approvals; }

/* ---------- call center ---------- */
let CD = null;
function newCallDraft() { return { type: 'delivery', lines: [], phone: '', name: '', area: '', addr: '', branch: '', fee: 0, notes: '', pay: 'cash' }; }
function vCall(m) {
  CD = CD || newCallDraft();
  const d = CD;
  m.innerHTML = `<div class="ord">
    <div class="card"><h3>بيانات العميل</h3>
      <label>رقم الموبايل</label><div class="row"><input id="ph" inputmode="tel" value="${esc(d.phone)}" placeholder="01xxxxxxxxx"><button class="btn" id="find">بحث</button></div>
      <div id="cinfo"></div>
      <label>الاسم</label><input id="nm" value="${esc(d.name)}">
      <label>نوع الأوردر</label><div class="seg" id="tp"><button data-t="delivery">دليفري</button><button data-t="pickup">استلام من الفرع</button></div>
      <div id="dl">
        <label>المنطقة</label><select id="ar"><option value="">اختار المنطقة...</option>${S.branches.map(b => `<optgroup label="فرع ${esc(b.n)}">${S.areas.filter(a => a.branch === b.id).map(a => `<option value="${a.id}" ${a.id === d.area ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</optgroup>`).join('')}</select>
        <label>العنوان بالتفصيل</label><textarea id="ad" rows="2" placeholder="الشارع، رقم العمارة، الدور، علامة مميزة">${esc(d.addr)}</textarea>
        <div id="savedA"></div>
      </div>
      <label>الفرع</label><select id="bs"><option value="">اختار الفرع...</option>${S.branches.map(b => `<option value="${b.id}" ${b.id === d.branch ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>
      <div id="sug" class="sm" style="margin-top:6px"></div>
      <label>ملاحظات للفرع</label><input id="nt" value="${esc(d.notes)}">
    </div>
    <div class="card" id="mw"></div>
    <div class="card cartc"><h3>الأوردر</h3><div class="cart" id="cl"></div><div id="tt"></div><div id="adj"></div>
      <div id="holdN"></div>
      <div class="row" style="margin-top:12px"><button class="btn" id="clr">مسح</button><button class="btn p grow" id="send">إرسال للفرع</button></div></div>
  </div>`;
  const ph = $('#ph'), refreshCust = () => {
    const p = normPhone(ph.value); d.phone = p;
    const c = p.length >= 11 ? cust(p) : null, ci = $('#cinfo');
    if (p.length < 11) { ci.innerHTML = ''; d._new = null; } else {
      const past = S.orders.filter(o => o.cust && o.cust.phone === p);
      d._new = isNewCustomer(p);
      ci.innerHTML = `<div class="custbox">${c ? `<b>${esc(c.n)}</b> · ${past.length} أوردر قبل كده${past[0] ? ' · آخر أوردر ' + fmtD(past[past.length - 1].at) : ''}` : '<span class="new">عميل جديد</span>'}
        ${d._new ? '<div class="new sm">أول أوردر دليفري: هيتعلق هولد لحد ما يدفع ' + S.settings.depositPct + '% مقدم.</div>' : '<div class="sm" style="color:var(--ok)">عميل قديم: الأوردر يروح للفرع على طول.</div>'}
        ${c && c.note ? '<div class="sm">ملاحظة: ' + esc(c.note) + '</div>' : ''}</div>`;
      if (c && !d.name) { d.name = c.n; $('#nm').value = c.n; }
      const sa = $('#savedA');
      if (c && c.addrs.length) {
        const drawSA = () => {
          sa.innerHTML = `<label>عناوين العميل (${c.addrs.length})</label>${c.addrs.map((a, i) => `<button class="btn sm ${a.area === d.area && a.text === d.addr ? 'on' : ''}" style="margin:2px;white-space:normal;text-align:start;display:block;width:100%" data-sa="${i}">📍 ${esc((area(a.area) || {}).n || '')} · ${esc(a.text)}</button>`).join('')}<button class="btn sm" id="nad" style="margin-top:4px">+ عنوان جديد</button>`;
          sa.querySelectorAll('[data-sa]').forEach(b => b.onclick = () => { const a = c.addrs[+b.dataset.sa]; d.area = a.area; d.addr = a.text; $('#ar').value = a.area; $('#ad').value = a.text; pickArea(); drawSA(); });
          $('#nad').onclick = () => { d.area = ''; d.addr = ''; $('#ar').value = ''; $('#ad').value = ''; $('#bs').value = ''; d.branch = ''; d.fee = 0; sug(); upd(); drawSA(); $('#ar').focus(); toast('اكتب العنوان الجديد، وهيتحفظ للعميل مع الأوردر.'); };
        };
        drawSA();
        if (!d.area && c.addrs[0]) { const a = c.addrs[c.addrs.length - 1]; d.area = a.area; d.addr = a.text; $('#ar').value = a.area; $('#ad').value = a.text; pickArea(); }
      } else sa.innerHTML = '';
    }
    holdNote();
  };
  const pickArea = () => {
    const a = area($('#ar').value); d.area = a ? a.id : '';
    if (a) { d.branch = a.branch; d.fee = a.fee; $('#bs').value = a.branch; }
    sug(); upd();
  };
  const sug = () => {
    const a = area(d.area), s = $('#sug');
    if (d.type === 'delivery' && a) s.innerHTML = a.branch === d.branch ? `<span style="color:var(--ok)">✓ أقرب فرع للمنطقة دي: <b>${esc(br(a.branch).n)}</b> · توصيل ${money(a.fee)} ج</span>` : `<span class="new">الفرع الأقرب للمنطقة دي هو ${esc(br(a.branch).n)}، وانت اخترت ${esc(br(d.branch).n)}.</span>`;
    else s.innerHTML = '';
  };
  const holdNote = () => { $('#holdN').innerHTML = d.type === 'delivery' && d._new && d.lines.length ? `<div class="note" style="margin-top:10px">العميل جديد: الأوردر هيتعلق هولد. المقدم المطلوب <b>${money(Math.ceil(calc(draftOrder()).total * S.settings.depositPct / 100))} ج</b>.</div>` : ''; };
  const draftOrder = () => ({ type: d.type, lines: d.lines, fee: d.fee, disc: d.disc, noTax: d.noTax, noService: d.noService });
  const seg = () => { $('#tp').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); $('#dl').classList.toggle('hide', d.type !== 'delivery'); };
  const upd = () => {
    $('#cl').innerHTML = cartLines(d, upd);
    const o = draftOrder(); $('#tt').innerHTML = totalsHtml(o);
    const a = adjustButtons(d, upd); $('#adj').innerHTML = d.lines.length ? a.html : ''; a.bind($('#adj'));
    holdNote();
  };
  seg(); upd(); refreshCust(); sug();
  $('#find').onclick = refreshCust; ph.oninput = () => { if (normPhone(ph.value).length >= 11) refreshCust(); };
  $('#nm').oninput = e => d.name = e.target.value;
  $('#ad').oninput = e => d.addr = e.target.value;
  $('#nt').oninput = e => d.notes = e.target.value;
  $('#ar').onchange = pickArea;
  $('#bs').onchange = e => { d.branch = e.target.value; sug(); drawMenu(); };
  $('#tp').querySelectorAll('button').forEach(b => b.onclick = () => { d.type = b.dataset.t; if (d.type !== 'delivery') d.fee = 0; else { const a = area(d.area); d.fee = a ? a.fee : 0; } seg(); sug(); upd(); });
  const drawMenu = menuWidget($('#mw'), d, upd);
  $('#clr').onclick = () => { const go = () => { CD = newCallDraft(); render(); }; d.lines.length ? sure('تمسح الأوردر ده؟', go) : go(); };
  $('#send').onclick = () => {
    const p = normPhone(d.phone);
    if (!/^01[0125]\d{8}$/.test(p)) return toast('رقم الموبايل مش صح.');
    if (d.name.trim().length < 2) return toast('اكتب اسم العميل.');
    if (d.type === 'delivery' && (!d.area || d.addr.trim().length < 5)) return toast('اختار المنطقة واكتب العنوان.');
    if (!d.branch) return toast('اختار الفرع.');
    if (!d.lines.length) return toast('الأوردر فاضي.');
    if (ptsStale(d)) { d.disc = null; upd(); return toast('رقم الموبايل اتغيّر، فخصم النقاط اتشال. راجع الإجمالي وابعت تاني.'); }
    const offL = d.lines.filter(l => isOff(d.branch, l.id)); if (offL.length) return toast('في أصناف واقفة في الفرع ده: ' + offL.map(l => l.n).join('، '));
    const hold = d.type === 'delivery' && isNewCustomer(p);
    let c = cust(p);
    if (!c) { c = { phone: p, n: d.name.trim(), addrs: [], note: '' }; S.customers.push(c); } else c.n = d.name.trim();
    if (d.type === 'delivery' && !c.addrs.some(a => a.area === d.area && a.text === d.addr.trim())) c.addrs.push({ area: d.area, text: d.addr.trim() });
    const o = { id: uid(), no: ONLINE ? null : S.settings.nextNo++, at: now(), src: 'call', type: d.type, branch: d.branch, area: d.type === 'delivery' ? d.area : null, addr: d.type === 'delivery' ? d.addr.trim() : null, fee: d.type === 'delivery' ? d.fee : 0, cust: { phone: p, n: d.name.trim() }, lines: d.lines.map(({ key, ...l }) => l), disc: d.disc || null, noTax: d.noTax || null, noService: d.noService || null, notes: d.notes.trim(), status: hold ? 'hold' : 'new', times: { [hold ? 'hold' : 'new']: now() }, by: ME.id, log: [] };
    if (hold) o.hold = { need: Math.ceil(calc(o).total * S.settings.depositPct / 100), paid: 0 };
    log(o, hold ? 'اتعمل هولد (عميل جديد)' : 'اتبعت للفرع'); flushApprovals(Object.assign(o, { _approvals: d._approvals }));
    S.orders.unshift(o); save('order'); CD = newCallDraft();
    if (hold) { toast('الأوردر #' + o.no + ' اتعلق هولد لحد ما العميل يدفع المقدم.'); depositDialog(o); }
    else toast('الأوردر #' + o.no + ' اتبعت لفرع ' + br(o.branch).n);
    render();
  };
}

function depositDialog(o, after) {
  const c = calc(o), isHold = o.status === 'hold', need = isHold ? o.hold.need : 0, already = c.deposit;
  modal(`<h2>${isHold ? 'تسجيل المقدم' : 'تسجيل دفع أونلاين'} · #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2>
    <p class="sm">العميل ${esc(o.cust.n)} · ${esc(o.cust.phone)}<br>الإجمالي ${money(c.total)} ج${already ? ' · مدفوع قبل كده ' + money(already) : ''}${isHold ? ` · المقدم المطلوب <b style="color:var(--gold)">${money(need)} ج</b>` : ''}</p>
    <label>طريقة الدفع</label><select id="pm"><option value="instapay">إنستاباي</option><option value="wallet">فودافون كاش</option><option value="card">لينك دفع / فيزا</option></select>
    <label>المبلغ اللي اتدفع</label><div class="row"><input id="pa" type="text" inputmode="decimal" value="${isHold ? need : c.due}"><button class="btn sm" id="pfull">الفاتورة كلها (${money(c.due)})</button></div>
    <label>رقم العملية / المرجع</label><input id="pr" placeholder="رقم التحويل">
    <div class="row" style="margin-top:12px"><button class="btn" data-x>${isHold ? 'لسه مدفعش (يفضل هولد)' : 'رجوع'}</button><button class="btn ok grow" id="pok">${isHold ? 'اتدفع، ابعت للفرع' : 'سجّل الدفع'}</button></div>`, m => {
    $('#pfull', m).onclick = () => $('#pa', m).value = c.due;
    $('#pok', m).onclick = () => {
      const a = +$('#pa', m).value, r = $('#pr', m).value.trim();
      if (!(a > 0)) return toast('اكتب المبلغ.');
      if (a > c.due + 0.01) return toast('المبلغ أكبر من المطلوب (' + money(c.due) + ').');
      if (isHold && a + already < need) return toast('المبلغ أقل من المقدم المطلوب. لو عايز تكمل بأقل، المشرف يفك الهولد.');
      if (!r) return toast('اكتب رقم العملية علشان المراجعة.');
      const method = $('#pm', m).value;
      o.hold = Object.assign(o.hold || { need: 0 }, { paid: already + a, method, ref: (o.hold && o.hold.ref ? o.hold.ref + ' + ' : '') + r, by: ME.id, at: now() });
      const full = a + already >= c.total - 0.01;
      audit(isHold ? 'تسجيل مقدم' : 'تسجيل دفع أونلاين', o, `${money(a)} ج · ${PAYS[method]} · ${r}${full ? ' · مدفوع بالكامل' : ''}`);
      if (isHold) { o.status = 'new'; (o.times = o.times || {}).new = now(); log(o, `اتدفع ${money(a)} (${PAYS[method]} · ${r}) واتبعت للفرع`); }
      else log(o, `اتسجل دفع ${money(a)} (${PAYS[method]} · ${r})${full ? '، الأوردر مدفوع بالكامل' : ''}`);
      save('order'); close(); toast(full ? 'الأوردر #' + o.no + ' بقى مدفوع بالكامل.' : 'اتسجل الدفع.'); after ? after() : render();
    };
  });
}

/* ---------- website orders ---------- */
function guessArea(text) { const t = String(text || ''); return S.areas.filter(a => t.includes(a.n.split(' - ')[0])).sort((x, y) => y.n.length - x.n.length)[0] || null; }
function vWeb(m) {
  const ws = S.orders.filter(o => o.status === 'web').sort((a, b) => a.at - b.at);
  m.innerHTML = `<div class="row w" style="margin-bottom:10px"><h2 class="grow" style="margin:0">أوردرات الموقع <span class="mut sm">(اتصل بالعميل، أكد البيانات، وبعدين ابعته للفرع)</span></h2>${ONLINE ? '' : '<button class="btn sm" id="fake">تجربة: أوردر جاي من الموقع</button>'}</div>
    ${ws.length ? '' : '<p class="mut">مفيش أوردرات جديدة من الموقع.</p>'}<div class="board" id="wb"></div>`;
  if ($('#fake')) $('#fake').onclick = fakeWebOrder;
  ws.forEach(o => $('#wb').appendChild(orderCard(o, [
    ['أكدت مع العميل', 'p', () => confirmWeb(o)],
    ['مردّش', '', () => { o.tries = (o.tries || 0) + 1; log(o, 'اتصال ومردش (محاولة ' + o.tries + ')'); save('order'); render(); toast('اتسجلت محاولة الاتصال.'); }],
    ['إلغاء', 'bad', () => cancelOrder(o)],
  ])));
  m.querySelectorAll('.oc').forEach((el, i) => { const o = ws[i]; if (o.tries) el.querySelector('.h').insertAdjacentHTML('afterend', `<div class="sm" style="color:var(--gold)">اتصلنا ${o.tries} مرة ومردش</div>`); });
}
function confirmWeb(o) {
  const c0 = cust(o.cust.phone), isNew = o.type === 'delivery' && isNewCustomer(o.cust.phone);
  const g = o.area ? area(o.area) : guessArea(o.addr);
  modal(`<h2>تأكيد أوردر الموقع #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2>
    <div class="custbox">${c0 ? '<b>' + esc(c0.n) + '</b> عميل قديم' : '<span class="new">عميل جديد</span>'} · ${esc(o.cust.phone)}${isNew ? `<div class="new sm">أول أوردر دليفري: لازم مقدم ${S.settings.depositPct}% قبل ما يروح للفرع.</div>` : ''}</div>
    <label>الاسم</label><input id="wn" value="${esc(o.cust.n)}">
    ${o.type === 'delivery' ? `<label>المنطقة</label><select id="wa"><option value="">اختار...</option>${S.areas.map(a => `<option value="${a.id}" ${g && g.id === a.id ? 'selected' : ''}>${esc(a.n)} (فرع ${esc(br(a.branch).n)})</option>`).join('')}</select>
    <label>العنوان</label><textarea id="wd" rows="2">${esc(o.addr || '')}</textarea>` : ''}
    <label>الفرع</label><select id="wbr">${S.branches.map(b => `<option value="${b.id}" ${(o.branch || (g && g.branch)) === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>
    <p class="sm mut">بعد التأكيد تقدر تسجل دفع أونلاين (كامل أو جزء) من زرار "تسجيل دفع".</p>
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="wok">تمام، كمّل</button></div>`, m => {
    const syncB = () => { const a = area($('#wa', m) && $('#wa', m).value); if (a) $('#wbr', m).value = a.branch; };
    if ($('#wa', m)) $('#wa', m).onchange = syncB;
    $('#wok', m).onclick = () => {
      const n = $('#wn', m).value.trim(); if (n.length < 2) return toast('اكتب الاسم.');
      if (o.type === 'delivery') { const a = area($('#wa', m).value); if (!a) return toast('اختار المنطقة.'); o.area = a.id; o.fee = a.fee; o.addr = $('#wd', m).value.trim(); }
      o.branch = $('#wbr', m).value; o.cust.n = n;
      let cu = cust(o.cust.phone); if (!cu) { cu = { phone: o.cust.phone, n, addrs: [], note: '' }; S.customers.push(cu); } else cu.n = n;
      if (o.type === 'delivery' && !cu.addrs.some(x => x.area === o.area && x.text === o.addr)) cu.addrs.push({ area: o.area, text: o.addr });
      o.by = ME.id;
      if (isNew) { o.status = 'hold'; o.hold = Object.assign(o.hold || {}, { need: Math.ceil(calc(o).total * S.settings.depositPct / 100), paid: (o.hold && o.hold.paid) || 0 }); (o.times = o.times || {}).hold = now(); log(o, 'الكول سنتر أكد مع العميل، واتعلق هولد لحد المقدم'); }
      else { o.status = 'new'; (o.times = o.times || {}).new = now(); log(o, 'الكول سنتر أكد مع العميل واتبعت للفرع'); }
      audit('تأكيد أوردر موقع', o, n + ' · فرع ' + br(o.branch).n);
      save('order'); close();
      if (isNew) depositDialog(o); else { toast('الأوردر #' + o.no + ' اتبعت لفرع ' + br(o.branch).n); render(); }
    };
  });
}
function fakeWebOrder() {
  const names = ['ياسمين خالد', 'عمر حسام', 'نورهان عادل', 'مصطفى رأفت', 'سلمى طارق'], streets = ['ش الطيران، مدينة نصر', 'ش التسعين، التجمع الخامس', 'الرحاب، مرحلة 4', 'ش النزهة، مصر الجديدة', 'الشيخ زايد، الحي 16'];
  const items = M().cats.flatMap(c => c.items.filter(i => !i.off).map(i => [c, i])); const pick = () => items[Math.floor(Math.random() * items.length)];
  const lines = []; for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) { const [c, i] = pick(); const ks = i.p.map((p, j) => [p, j]).filter(([p]) => +p > 0); const kk = ks[Math.floor(Math.random() * ks.length)][1]; const d = { lines }; addLine(d, c, i, kk); }
  const pickup = Math.random() < .2, addr = streets[Math.floor(Math.random() * streets.length)], g = guessArea(addr);
  const o = { id: uid(), no: ONLINE ? null : S.settings.nextNo++, at: now(), src: 'web', type: pickup ? 'pickup' : 'delivery', branch: pickup ? S.branches[0].id : (g ? g.branch : ''), area: pickup ? null : (g ? g.id : null), addr: pickup ? null : '12 ' + addr, fee: !pickup && g ? g.fee : 0,
    cust: { phone: '010' + String(Math.floor(1e7 + Math.random() * 9e7)), n: names[Math.floor(Math.random() * names.length)] }, lines: lines.map(({ key, ...l }) => l), notes: Math.random() < .5 ? 'من فضلك الصوص زيادة' : '', status: 'web', times: { web: now() }, by: null, log: [] };
  o.log.push({ at: now(), by: null, txt: 'وصل من الموقع' });
  S.orders.unshift(o); save('order'); ding(); toast('وصل أوردر جديد من الموقع #' + o.no); render();
}

function vHolds(m) {
  const hs = S.orders.filter(o => o.status === 'hold');
  m.innerHTML = `<h2>أوردرات الهولد <span class="mut sm">(عملاء جداد مستنيين يدفعوا المقدم)</span></h2>${hs.length ? '' : '<p class="mut">مفيش أوردرات معلقة دلوقتي.</p>'}<div class="board" id="hb"></div>`;
  const b = $('#hb');
  hs.forEach(o => {
    const el = orderCard(o, [
      ['تسجيل المقدم', 'g', () => depositDialog(o)],
      ['فك الهولد من غير مقدم', '', () => needSup('فك الهولد من غير مقدم', sup => { o.status = 'new'; (o.times = o.times || {}).new = now(); o.hold.releasedBy = sup.id; log(o, 'المشرف فك الهولد من غير مقدم', sup); audit('فك هولد بدون مقدم', o, 'طلب ' + ME.n, sup); save('order'); render(); })],
      ['إلغاء', 'bad', () => cancelOrder(o)],
    ]);
    b.appendChild(el);
  });
}

function payBadge(o) {
  const c = calc(o);
  if (o.status === 'cancel') return '';
  if (o.status === 'done') return `<div class="paid full">✓ اتحصل بالكامل · ${money(c.total)} ج</div>`;
  if (c.due <= 0) return `<div class="paid full">✓ مدفوع بالكامل أونلاين (${PAYS[o.hold.method] || ''}) · متحصلش أي فلوس</div>`;
  if (c.deposit > 0) return `<div class="paid part">مدفوع ${money(c.deposit)} ج (${PAYS[o.hold.method] || ''}) · <b>حصّل ${money(c.due)} ج</b></div>`;
  return `<div class="paid none">مش مدفوع · <b>حصّل ${money(c.due)} ج</b> عند ${o.type === 'delivery' ? 'التوصيل' : 'الاستلام'}</div>`;
}
/* ---------- order cards ---------- */
function orderCard(o, actions) {
  const c = calc(o), el = document.createElement('div');
  const mins = Math.round((now() - o.at) / 60000);
  el.className = 'oc ' + o.status;
  el.innerHTML = `<div class="h"><span class="no">#${o.no || '…'}</span><span class="st ${o.status}">${stLabel(o)}</span></div>
    ${stepper(o)}
    <div class="sm"><b>${TYPES[o.type]}</b>${o.type === 'dine' ? ' · ترابيزة ' + esc(o.table) : ''} · فرع ${esc(br(o.branch).n)} · ${fmtT(o.at)} <span class="mut">(من ${mins} د)</span> ${o.src === 'call' ? '<span class="pill">كول سنتر</span>' : o.src === 'web' ? '<span class="pill" style="color:var(--blue)">الموقع</span>' : ''}</div>
    ${o.cust ? `<div class="sm">${esc(o.cust.n)} · <a href="tel:${esc(o.cust.phone)}" style="color:var(--gold)">${esc(o.cust.phone)}</a>${o.addr ? '<br>' + esc((area(o.area) || {}).n || '') + ' · ' + esc(o.addr) : ''}</div>` : ''}
    <ul>${o.lines.map(l => `<li>${l.q} × ${esc(l.n)}${l.l ? ' (' + esc(l.l) + ')' : ''}${l.m ? ' <span class="modl">+ ' + esc(modNames(l)) + '</span>' : ''}${l.note ? ' <span style="color:var(--gold)">· ' + esc(l.note) + '</span>' : ''}${l.add ? ' <span class="addtag">إضافة</span>' : ''}</li>`).join('')}</ul>
    ${o.notes ? `<div class="note">${esc(o.notes)}</div>` : ''}
    <div class="row sm" style="justify-content:space-between"><span>الإجمالي <b class="num">${money(c.total)}</b></span><span class="mut">${o.src === 'web' ? 'من الموقع' : ''}</span></div>
    ${payBadge(o)}
    ${o.driver ? `<div class="drv">🛵 مع الطيار <b>${esc(o.driver)}</b>${(drv(o.driverId) || {}).phone ? ' · ' + esc(drv(o.driverId).phone) : ''}${o.times && o.times.out ? ' · خرج ' + fmtT(o.times.out) + (o.status === 'out' ? ' (من ' + Math.round((now() - o.times.out) / 60000) + ' د)' : '') : ''}</div>` : ''}
    <div class="row w acts"></div>`;
  const a = $('.acts', el);
  actions.forEach(([t, cls, fn]) => { const b = document.createElement('button'); b.className = 'btn sm ' + cls; b.textContent = t; b.onclick = fn; a.appendChild(b); });
  if (canAdd(o)) { const ab = document.createElement('button'); ab.className = 'btn sm'; ab.textContent = '+ زوّد أصناف'; ab.onclick = () => addItemsDialog(o); a.appendChild(ab); }
  const pb = document.createElement('button'); pb.className = 'btn sm'; pb.textContent = 'طباعة'; pb.onclick = () => printReceipt(o); a.appendChild(pb);
  const db = document.createElement('button'); db.className = 'btn sm'; db.textContent = 'التفاصيل'; db.onclick = () => detail(o); a.appendChild(db);
  return el;
}
/* ---------- adding items to an order that is already placed (customer wants more) ---------- */
const ADD_OK = ['web', 'hold', 'new', 'prep', 'ready'];
function canAdd(o) { return ME && ME.role !== 'kitch' && ADD_OK.includes(o.status) && !(o.type === 'delivery' && o.status === 'ready' && o.driverId) && (ME.role !== 'cash' || o.branch === ME.branch); }
function addLinesTo(o, lines) {
  const round = (o.adds || 0) + 1; o.adds = round;
  lines.forEach(({ key, ...l }) => o.lines.push({ ...l, add: round }));
  log(o, 'إضافة: ' + lines.map(l => l.q + ' × ' + l.n + (l.l ? ' (' + l.l + ')' : '')).join('، '));
  if (o.status === 'ready') { o.status = 'prep'; (o.times = o.times || {}).prep = now(); log(o, 'رجع المطبخ عشان الإضافة'); }
  if (o.status === 'hold' && o.hold) o.hold.need = Math.ceil(calc(o).total * S.settings.depositPct / 100);
  audit('إضافة أصناف', o, lines.map(l => l.q + ' × ' + l.n).join('، '));
  save('order');
}
function addItemsDialog(o) {
  if (!canAdd(o)) return toast('الأوردر ده مينفعش يتزود عليه دلوقتي.');
  const d = { lines: [], branch: o.branch, type: o.type };
  modal(`<h2>زوّد أصناف على #${o.no || '…'}${o.type === 'dine' ? ' · ترابيزة ' + esc(o.table) : ''} <button class="btn sm" data-x>✕</button></h2>
    <p class="sm mut">الأصناف الجديدة هتتضاف على نفس الحساب${['new', 'prep', 'ready'].includes(o.status) ? '، وهتظهر في المطبخ مكتوب عليها "إضافة"' : ''}.</p>
    <div id="amw"></div><h3 style="margin:12px 0 6px">الإضافة</h3><div class="cart" id="acl"></div><div id="att" class="sm"></div>
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="aok">ضيف على الأوردر</button></div>`, mk => {
    mk.querySelector('.modal').classList.add('wide');
    const upd = () => { $('#acl', mk).innerHTML = cartLines(d, upd); const t = d.lines.reduce((a, l) => a + l.p * l.q, 0); $('#att', mk).innerHTML = d.lines.length ? 'الإضافة: <b class="num">' + money(t) + '</b> · الحساب الجديد للأوردر بعد الضرايب: <b class="num">' + money(calc({ ...o, lines: o.lines.concat(d.lines) }).total) + '</b>' : ''; };
    menuWidget($('#amw', mk), d, upd); upd();
    $('#aok', mk).onclick = () => {
      if (!d.lines.length) return toast('اختار الأصناف الأول.');
      const offL = d.lines.filter(l => isOff(o.branch, l.id)); if (offL.length) return toast('أصناف واقفة في الفرع: ' + offL.map(l => l.n).join('، '));
      if (!canAdd(o)) { close(); return toast('حالة الأوردر اتغيرت ومينفعش يتزود عليه.'); }
      addLinesTo(o, d.lines); close(); toast('اتضافت الأصناف على #' + (o.no || '…')); render();
    };
  });
}

/* ---------- dining room: one open bill per table ---------- */
const openTable = (branch, table) => S.orders.find(o => o.branch === branch && o.type === 'dine' && String(o.table) === String(table) && !['done', 'cancel'].includes(o.status));
function vTables(m) {
  const bid = ME.branch || KB || (S.branches[0] || {}).id; KB = bid;
  const ts = S.orders.filter(o => o.branch === bid && o.type === 'dine' && !['done', 'cancel'].includes(o.status)).sort((a, b) => (parseInt(a.table) || 0) - (parseInt(b.table) || 0) || String(a.table).localeCompare(String(b.table)));
  m.innerHTML = `<div class="row" style="margin-bottom:12px"><h2 class="grow" style="margin:0">الترابيزات المفتوحة · فرع ${esc(br(bid).n)}</h2>
    ${ME.branch ? '' : `<select id="tbb" style="width:auto">${S.branches.map(b => `<option value="${b.id}" ${b.id === bid ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>`}
    <button class="btn p" id="tnew">+ ترابيزة جديدة</button></div>
    ${ts.length ? '' : '<p class="mut">مفيش ترابيزات مفتوحة دلوقتي.</p>'}
    <div class="tgrid">${ts.map(o => { const c = calc(o); return `<div class="tcard ${o.status}"><div class="tnum">${esc(o.table)}</div>
      <div class="sm">#${o.no || '…'} · من ${Math.round((now() - o.at) / 60000)} د · ${o.lines.reduce((a, l) => a + l.q, 0)} صنف</div>
      <div class="ttot num">${money(c.total)} ج</div><div class="sm mut">${o.status === 'prep' ? 'في المطبخ' : 'اتقدم'}</div>
      <div class="row w"><button class="btn sm" data-ta="${o.id}">+ زوّد</button><button class="btn sm" data-tv="${o.id}">الحساب</button><button class="btn sm" data-tm="${o.id}">نقل / دمج</button><button class="btn sm" data-ts="${o.id}">تقسيم</button><button class="btn sm ok" data-tp="${o.id}">دفع وقفل</button></div></div>`; }).join('')}</div>`;
  const f = id => S.orders.find(o => o.id === id);
  if ($('#tbb', m)) $('#tbb', m).onchange = e => { KB = e.target.value; render(); };
  $('#tnew', m).onclick = () => { PD = { type: 'dine', table: '', lines: [], branch: bid, name: '', phone: '' }; VIEW = 'pos'; render(); };
  m.querySelectorAll('[data-ta]').forEach(b => b.onclick = () => addItemsDialog(f(b.dataset.ta)));
  m.querySelectorAll('[data-tv]').forEach(b => b.onclick = () => detail(f(b.dataset.tv)));
  m.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => payDialog(f(b.dataset.tp)));
  m.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => moveTable(f(b.dataset.tm)));
  m.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => splitBill(f(b.dataset.ts)));
}
// move a table's bill to another table; if that table is open too, the two bills become one
function moveTable(o) {
  const others = S.orders.filter(x => x !== o && x.branch === o.branch && x.type === 'dine' && !['done', 'cancel'].includes(x.status));
  modal(`<h2>نقل أو دمج ترابيزة ${esc(o.table)} <button class="btn sm" data-x>✕</button></h2>
    <label>انقلها لترابيزة رقم</label><div class="row"><input id="mvt" inputmode="numeric"><button class="btn p" id="mvgo">انقل</button></div>
    ${others.length ? `<label style="margin-top:14px">أو ادمجها في ترابيزة مفتوحة (الحسابين يبقوا حساب واحد)</label><div class="row w">${others.map(x => `<button class="btn" data-mg="${x.id}">ترابيزة ${esc(x.table)} <span class="mut sm">#${x.no || '…'}</span></button>`).join('')}</div>` : ''}`, mk => {
    setTimeout(() => $('#mvt', mk).focus(), 30);
    const go = () => {
      const t = toLatin($('#mvt', mk).value).trim(); if (!t) return toast('اكتب رقم الترابيزة.'); if (t === String(o.table)) return toast('دي نفس الترابيزة.');
      const ot = openTable(o.branch, t);
      if (ot) { close(); return sure(`ترابيزة ${t} مفتوحة. تدمج حساب ترابيزة ${o.table} فيها؟`, () => mergeTables(o, ot)); }
      const was = o.table; o.table = t; log(o, `اتنقلت من ترابيزة ${was} لترابيزة ${t}`); audit('نقل ترابيزة', o, `${was} ← ${t}`); save('order'); close(); render(); toast(`اتنقلت لترابيزة ${t}.`);
    };
    $('#mvgo', mk).onclick = go; $('#mvt', mk).onkeydown = e => { if (e.key === 'Enter') go(); };
    mk.querySelectorAll('[data-mg]').forEach(b => b.onclick = () => { const ot = S.orders.find(x => x.id === b.dataset.mg); close(); mergeTables(o, ot); });
  });
}
function mergeTables(src, dst) {
  if (!src || !dst || src.status === 'done' || dst.status === 'done') return toast('الحساب ده اتقفل خلاص.');
  if (src.disc || src.noTax || src.noService) return toast(`حساب ترابيزة ${src.table} عليه خصم أو شيل ضرايب. شيله الأول وبعدين ادمج.`);
  src.lines.forEach(({ add, ...l }) => dst.lines.push(l)); // round tags belong to the old bill
  if (dst.status === 'ready' && src.status !== 'ready') { dst.status = 'prep'; (dst.times = dst.times || {}).prep = now(); }
  log(dst, `اتدمج فيها حساب ترابيزة ${src.table} (#${src.no || '…'})`);
  src.status = 'cancel'; src.merged = { into: dst.id, no: dst.no, at: now() }; src.cancel = { by: ME.id, reason: `اتدمجت في ترابيزة ${dst.table} (#${dst.no || '…'})`, at: now() }; src.lines = []; (src.times = src.times || {}).cancel = now();
  log(src, src.cancel.reason); audit('دمج ترابيزات', dst, `ترابيزة ${src.table} ← ترابيزة ${dst.table}`);
  save('order'); render(); toast(`اتدمجت ترابيزة ${src.table} في ترابيزة ${dst.table}.`);
}
// split some items off a table's bill into a separate bill (e.g. 5 -> 5/2) that is paid on its own
function splitBill(o) {
  const take = o.lines.map(() => 0);
  modal(`<h2>تقسيم حساب ترابيزة ${esc(o.table)} <button class="btn sm" data-x>✕</button></h2>
    <p class="sm mut">اختار الأصناف اللي هتتحاسب لوحدها. هتطلع في حساب جديد على نفس الترابيزة. (لو عايز تقسم الحساب بالتساوي، استخدم "تقسيم الدفع" وانت بتحصّل.)</p>
    <div id="spl"></div><div id="spt" class="sm" style="margin-top:8px"></div>
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="spok">افصلهم في حساب لوحده</button></div>`, mk => {
    const draw = () => {
      $('#spl', mk).innerHTML = o.lines.map((l, i) => `<div class="ln"><div><div class="b sm">${lnName(l)}</div>${l.m ? '<div class="sm modl">+ ' + esc(modNames(l)) + '</div>' : ''}<div class="sm mut">${money(l.p)} · موجود ${l.q}</div></div><div class="qty"><button class="btn" data-sq="-1" data-i="${i}">−</button><b class="num">${take[i]}</b><button class="btn" data-sq="1" data-i="${i}">+</button></div><div></div></div>`).join('');
      mk.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => { const i = +b.dataset.i; take[i] = Math.max(0, Math.min(o.lines[i].q, take[i] + +b.dataset.sq)); draw(); });
      const moved = o.lines.map((l, i) => ({ ...l, q: take[i] })).filter(l => l.q > 0);
      $('#spt', mk).innerHTML = moved.length ? 'الحساب الجديد: <b class="num">' + money(calc({ ...o, lines: moved, disc: null }).total) + '</b> ج' : '';
    };
    draw();
    $('#spok', mk).onclick = () => {
      const moved = o.lines.map((l, i) => ({ ...l, q: take[i] })).filter(l => l.q > 0);
      if (!moved.length) return toast('اختار الأصناف الأول.');
      const left = o.lines.map((l, i) => ({ ...l, q: l.q - take[i] })).filter(l => l.q > 0);
      if (!left.length) return toast('مينفعش تنقل كل الأصناف. لو عايز تغير الترابيزة استخدم "نقل".');
      const base = String(o.table).split('/')[0]; let k = 2; while (openTable(o.branch, base + '/' + k)) k++;
      const n = { id: uid(), no: ONLINE ? null : S.settings.nextNo++, at: now(), src: 'pos', type: 'dine', table: base + '/' + k, branch: o.branch, cust: null, lines: moved, disc: null, noTax: o.noTax || null, noService: o.noService || null, status: o.status, times: { ...(o.times || {}) }, adds: o.adds || 0, by: ME.id, split: o.id, log: [] };
      o.lines = left;
      log(n, `اتفصل من حساب ترابيزة ${o.table} (#${o.no || '…'})`); log(o, `اتفصل منها حساب ترابيزة ${n.table}: ` + moved.map(l => l.q + ' × ' + l.n).join('، '));
      audit('تقسيم حساب', o, `ترابيزة ${o.table} ← ${n.table}`);
      // the split part was already sent to the kitchen with the original bill: don't print it again
      try { const P = JSON.parse(localStorage.getItem('sz-printed')) || {}; P[n.id + ':0'] = now(); for (let r = 1; r <= (n.adds || 0); r++) P[n.id + ':' + r] = now(); localStorage.setItem('sz-printed', JSON.stringify(P)); } catch (e) {}
      S.orders.unshift(n); save('order'); close(); render(); toast(`اتعمل حساب جديد: ترابيزة ${n.table}.`);
    };
  });
}
function setStatus(o, s, txt) { o.status = s; (o.times = o.times || {})[s] = now(); log(o, txt || ST[s]); save('order'); render(); }
function branchActions(o) {
  const A = [];
  if (o.status === 'new') A.push(['استلمت، ابدأ التجهيز', 'p', () => setStatus(o, 'prep', 'الفرع استلم الأوردر')]);
  if (o.status === 'prep') A.push(['جاهز', 'g', () => setStatus(o, 'ready')]);
  if ((o.status === 'ready' || o.status === 'prep') && o.type === 'delivery') A.push([o.status === 'prep' ? 'جاهز وخرج مع طيار' : 'خرج مع الطيار', 'p', () => pickDriver(o)]);
  if (o.status === 'out') A.push(['وصل للعميل', 'ok', () => payDialog(o)], ['غيّر الطيار', '', () => pickDriver(o)]);
  if (o.type !== 'dine' && ['new', 'prep', 'ready'].includes(o.status) && calc(o).due > 0 && ME.role !== 'cash') A.push(['تسجيل دفع', '', () => depositDialog(o)]);
  if ((o.status === 'ready' && o.type !== 'delivery') || (o.type === 'dine' && o.status === 'prep')) A.push(['تحصيل وقفل', 'ok', () => payDialog(o)]);
  if (o.status !== 'done' && o.status !== 'cancel') {
    A.push(['خصم / ضريبة', '', () => { const tmp = adjustButtons(o, () => { flushApprovals(o); log(o, 'تعديل خصم/ضريبة'); save('order'); render(); close(); }); modal(`<h2>تعديل الفاتورة #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2>${totalsHtml(o)}${tmp.html}`, mk => tmp.bind(mk)); }]);
    A.push(['إلغاء', 'bad', () => cancelOrder(o)]);
  }
  return A;
}
function pickDriver(o) {
  const list = (S.drivers || []).filter(d => d.branch === o.branch && !d.off);
  const busy = d => S.orders.filter(x => x.driverId === d.id && x.status === 'out' && x.id !== o.id);
  modal(`<h2>مين هيوصّل أوردر #${o.no || '…'}؟ <button class="btn sm" data-x>✕</button></h2>
    <div style="display:grid;gap:8px">${list.map(d => { const b = busy(d); return `<button class="btn ${o.driverId === d.id ? 'on' : ''}" data-dr="${d.id}" style="text-align:start;display:flex;justify-content:space-between"><b>🛵 ${esc(d.n)}</b><span class="sm ${b.length ? '' : 'mut'}" style="${b.length ? 'color:var(--gold)' : ''}">${b.length ? 'معاه ' + b.map(x => '#' + x.no).join('، ') : 'فاضي في الفرع'}</span></button>`; }).join('') || '<p class="mut">مفيش طيارين متسجلين للفرع ده.</p>'}</div>
    <label>أو اكتب اسم طيار مش في القايمة</label><div class="row"><input id="dn"><button class="btn" id="dok">تمام</button></div>`, m => {
    const go = (id, n) => { const was = o.status === 'out'; o.driverId = id; o.driver = n; close(); if (o.status === 'prep') (o.times = o.times || {}).ready = now(); if (was) { log(o, 'الطيار اتغير لـ ' + n); save('order'); render(); } else setStatus(o, 'out', 'خرج مع الطيار ' + n); };
    m.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => go(b.dataset.dr, drv(b.dataset.dr).n));
    $('#dok', m).onclick = () => { const n = $('#dn', m).value.trim(); if (n) go(null, n); };
  });
}
function cancelOrder(o) {
  ask('سبب إلغاء الأوردر #' + o.no, '', r => { if (!r) return toast('اكتب سبب الإلغاء.');
  needSup('إلغاء الأوردر #' + o.no, sup => { o.status = 'cancel'; o.cancel = { by: sup.id, reason: r.trim(), at: now() }; log(o, 'اتلغى: ' + r.trim(), sup); audit('إلغاء أوردر', o, r.trim() + ' · طلب ' + ME.n, sup); save('order'); render(); }); });
}
function payDialog(o) {
  if (ME.role === 'cash' && !myShift()) return openShiftDialog(() => payDialog(o));
  const c = calc(o);
  modal(`<h2>${o.type === 'delivery' ? 'وصل للعميل' : 'تحصيل'} · #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2>${totalsHtml(o)}
    <div id="one"><label>طريقة الدفع</label><div class="seg" id="pm">${Object.entries(PAYS).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('')}</div>
    <label>المبلغ المستلم</label><input id="rc" type="text" inputmode="decimal" value="${c.due}"></div>
    <div id="many" class="hide"><label>الدفع مقسم <span class="mut sm">(المطلوب ${money(c.due)} ج)</span></label><div id="prs"></div>
      <div class="row w" style="margin-top:6px"><button class="btn sm" id="padd">+ طريقة دفع</button><span class="sm">قسّم بالتساوي على</span><input id="pn" type="text" inputmode="numeric" value="2" style="width:60px"><span class="sm">أشخاص</span><button class="btn sm" id="peq">قسّم</button></div></div>
    <div id="chg" class="sm" style="margin-top:6px"></div>
    <button class="btn sm" id="psplit" style="margin-top:8px">تقسيم الدفع (أكتر من طريقة أو أكتر من شخص)</button>
    <div class="row" style="margin-top:12px"><button class="btn ok grow" id="pk">تم الدفع، اقفل الأوردر</button><button class="btn" id="pp">قفل وطباعة</button></div>`, m => {
    let k = 'cash', split = false, rows = [];
    const seg = () => m.querySelectorAll('#pm button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); seg();
    m.querySelectorAll('#pm button').forEach(b => b.onclick = () => { k = b.dataset.k; seg(); chg(); });
    const sumRows = () => rows.reduce((s, r) => s + (+r.a || 0), 0);
    const drawRows = () => {
      $('#prs', m).innerHTML = rows.map((r, i) => `<div class="row" style="margin:4px 0"><select data-pm="${i}" style="width:auto">${Object.entries(PAYS).map(([kk, n]) => `<option value="${kk}" ${r.m === kk ? 'selected' : ''}>${n}</option>`).join('')}</select><input data-pa="${i}" type="text" inputmode="decimal" value="${r.a}" style="width:110px"><button class="btn sm bad" data-pdel="${i}">✕</button></div>`).join('');
      m.querySelectorAll('[data-pm]').forEach(e => e.onchange = () => { rows[+e.dataset.pm].m = e.value; chg(); });
      m.querySelectorAll('[data-pa]').forEach(e => e.oninput = () => { rows[+e.dataset.pa].a = toLatin(e.value); chg(); });
      m.querySelectorAll('[data-pdel]').forEach(e => e.onclick = () => { rows.splice(+e.dataset.pdel, 1); if (!rows.length) rows.push({ m: 'cash', a: c.due }); drawRows(); chg(); });
    };
    const chg = () => {
      if (!split) { const r = +$('#rc', m).value; $('#chg', m).innerHTML = r > c.due ? 'الباقي للعميل: <b>' + money(r - c.due) + '</b>' : ''; return; }
      const t = sumRows(), left = Math.round((c.due - t) * 100) / 100;
      $('#chg', m).innerHTML = left > 0 ? `<span style="color:var(--bad)">فاضل ${money(left)} ج</span>` : left < 0 ? 'الباقي للعميل: <b>' + money(-left) + '</b> (من الكاش)' : '<span style="color:var(--ok)">✓ المبلغ مظبوط</span>';
    };
    $('#rc', m).oninput = chg; chg();
    $('#psplit', m).onclick = () => { split = !split; $('#one', m).classList.toggle('hide', split); $('#many', m).classList.toggle('hide', !split); $('#psplit', m).textContent = split ? 'رجوع لطريقة دفع واحدة' : 'تقسيم الدفع (أكتر من طريقة أو أكتر من شخص)'; if (split && !rows.length) { const h = Math.floor(c.due / 2 * 100) / 100; rows = [{ m: 'cash', a: h }, { m: 'card', a: Math.round((c.due - h) * 100) / 100 }]; } drawRows(); chg(); };
    $('#padd', m).onclick = () => { rows.push({ m: 'cash', a: Math.max(0, Math.round((c.due - sumRows()) * 100) / 100) }); drawRows(); chg(); };
    $('#peq', m).onclick = () => { const n = Math.min(20, Math.max(2, parseInt(toLatin($('#pn', m).value)) || 2)); const each = Math.floor(c.due / n * 100) / 100; rows = Array.from({ length: n }, (x, i) => ({ m: (rows[i] && rows[i].m) || 'cash', a: i === n - 1 ? Math.round((c.due - each * (n - 1)) * 100) / 100 : each })); drawRows(); chg(); };
    const done = pr => {
      let pays;
      if (!split) { const r = +$('#rc', m).value; if (r < c.due - 0.001) return toast('المبلغ أقل من المطلوب.'); pays = [{ method: k, amount: c.due }]; }
      else {
        const rs = rows.map(r => ({ method: r.m, amount: Math.round((+r.a || 0) * 100) / 100 })).filter(r => r.amount > 0);
        const t = rs.reduce((s, r) => s + r.amount, 0), non = rs.filter(r => r.method !== 'cash').reduce((s, r) => s + r.amount, 0);
        if (t < c.due - 0.01) return toast('مجموع الدفع أقل من المطلوب.');
        if (non > c.due + 0.01) return toast('الفيزا والتحويلات أكبر من المطلوب. الزيادة تبقى في الكاش بس.');
        // extra cash is change given back: record only what was due
        let extra = Math.round((t - c.due) * 100) / 100;
        for (let i = rs.length - 1; i >= 0 && extra > 0; i--) if (rs[i].method === 'cash') { const cut = Math.min(rs[i].amount, extra); rs[i].amount = Math.round((rs[i].amount - cut) * 100) / 100; extra -= cut; }
        const g = {}; rs.filter(r => r.amount > 0).forEach(r => { g[r.method] = Math.round(((g[r.method] || 0) + r.amount) * 100) / 100; });
        pays = Object.entries(g).map(([method, amount]) => ({ method, amount }));
      }
      const sh = myShift();
      o.pay = { method: pays.length > 1 ? 'mixed' : pays[0].method, amount: c.due, pays, at: now(), by: ME.id, shift: sh ? sh.id : null }; o.closedAt = now(); close();
      setStatus(o, 'done', (o.type === 'delivery' ? 'وصل للعميل واتحصل ' : 'اتقفل واتحصل ') + money(c.due) + ' ' + pays.map(p => PAYS[p.method] + (pays.length > 1 ? ' ' + money(p.amount) : '')).join(' + ') + (o.driver ? ' (الطيار ' + o.driver + ')' : ''));
      if (pr || DEV.autoR) printHTML([receiptHTML(o)]);
    };
    $('#pk', m).onclick = () => done(false); $('#pp', m).onclick = () => done(true);
  });
}
const payParts = o => o.pay ? (o.pay.pays && o.pay.pays.length ? o.pay.pays : [{ method: o.pay.method || 'cash', amount: o.pay.amount }]) : [];
function detail(o) {
  const c = calc(o);
  modal(`<h2>أوردر #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2>
    <div class="sm">${TYPES[o.type]} · فرع ${esc(br(o.branch).n)} · ${fmtD(o.at)} ${fmtT(o.at)} · عمله ${esc(user(o.by).n)}</div>
    ${o.cust ? `<div class="sm">${esc(o.cust.n)} · ${esc(o.cust.phone)}${o.addr ? ' · ' + esc(o.addr) : ''}</div>` : ''}
    <table style="margin-top:8px"><tr><th>الصنف</th><th>الكمية</th><th>السعر</th></tr>${o.lines.map(l => `<tr><td>${esc(l.n)}${l.l ? ' (' + esc(l.l) + ')' : ''}${l.m ? '<div class="sm modl">+ ' + esc(modTxt(l)) + '</div>' : ''}${l.note ? '<div class="sm mut">' + esc(l.note) + '</div>' : ''}</td><td>${l.q}</td><td class="num">${money(l.p * l.q)}</td></tr>`).join('')}</table>
    ${totalsHtml(o)}
    ${o.hold && o.hold.ref ? `<div class="sm">المقدم: ${money(o.hold.paid)} · ${PAYS[o.hold.method]} · رقم العملية ${esc(o.hold.ref)}</div>` : ''}
    ${o.disc ? `<div class="sm">سبب الخصم: ${esc(o.disc.reason)}</div>` : ''}
    ${o.cancel ? `<div class="sm" style="color:var(--bad)">اتلغى بموافقة ${esc(user(o.cancel.by).n)}: ${esc(o.cancel.reason)}</div>` : ''}
    <h3 style="margin-top:12px">خط سير الأوردر</h3>
    <table>${(o.log || []).map(l => `<tr><td class="num sm">${fmtT(l.at)}</td><td class="sm">${esc(l.txt)}</td><td class="sm mut">${esc(user(l.by).n)}</td></tr>`).join('')}</table>`);
}
/* ---------- printing: thermal 80 mm (or 58 mm) receipts and kitchen tickets ---------- */
// per-device print settings (each PC has its own printer): paper width, auto kitchen tickets, auto receipt after payment
const DEV = (() => { try { return JSON.parse(localStorage.getItem('sz-dev')) || {}; } catch (e) { return {}; } })();
const saveDev = () => { try { localStorage.setItem('sz-dev', JSON.stringify(DEV)); } catch (e) {} };
function printHTML(pages) {
  if (!pages.length) return;
  const w = DEV.paper === 58 ? 58 : 80;
  const old = document.getElementById('prf'); if (old) old.remove();
  const f = document.createElement('iframe'); f.id = 'prf'; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px;top:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>print</title><style>@page{size:${w}mm auto;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Tahoma,Arial,sans-serif;color:#000;background:#fff}.pg{width:${w}mm;padding:2mm 3mm 6mm;font-size:${w === 58 ? 11 : 12.5}px;line-height:1.45;page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}table{width:100%;border-collapse:collapse}td{padding:1px 0;vertical-align:top}hr{border:0;border-top:1px dashed #000;margin:5px 0}.c{text-align:center}.l{text-align:left;white-space:nowrap;padding-right:6px}.big{font-size:1.7em;font-weight:bold}.k{list-style:none;padding:0;margin:4px 0}.k li{font-size:1.3em;margin:6px 0;font-weight:bold}.k .m{font-size:.85em}.k .n{font-size:.8em;font-weight:normal}.sm{font-size:.9em}</style></head><body>${pages.map(p => `<div class="pg">${p}</div>`).join('')}</body></html>`);
  d.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('الطباعة مش شغالة على الجهاز ده.'); } }, 200);
}
function receiptHTML(o) {
  const c = calc(o), b = br(o.branch), R = (t, v, bold) => `<tr><td>${bold ? '<b>' + t + '</b>' : t}</td><td class="l">${bold ? '<b>' + v + '</b>' : v}</td></tr>`;
  const pays = o.pay && o.pay.pays && o.pay.pays.length > 1 ? o.pay.pays : null;
  return `<div class="c"><b style="font-size:1.4em">شرمب زون</b><br>فرع ${esc(b.n)}<br><span class="sm">${esc(b.addr || '')}</span><br>الخط الساخن 15911</div><hr>
    <div>فاتورة <b>#${o.no || '…'}</b> · ${TYPES[o.type]}${o.type === 'dine' ? ' · ترابيزة <b>' + esc(o.table) + '</b>' : ''}<br>${new Date(o.closedAt || o.at).toLocaleString('ar-EG')}<br>الكاشير: ${esc(user(o.pay ? o.pay.by : o.by).n)}${o.driver ? '<br>الطيار: ' + esc(o.driver) : ''}</div>
    ${o.cust ? `<div>العميل: ${esc(o.cust.n)}${o.cust.phone ? ' · ' + esc(o.cust.phone) : ''}${o.addr ? '<br>' + esc((area(o.area) || {}).n || '') + ' · ' + esc(o.addr) : ''}</div>` : ''}<hr>
    <table>${o.lines.map(l => `<tr><td>${l.q}× ${lnName(l)}${l.m ? '<div class="sm">+ ' + esc(modTxt(l)) + '</div>' : ''}${l.note ? '<div class="sm">* ' + esc(l.note) + '</div>' : ''}</td><td class="l">${money(l.p * l.q)}</td></tr>`).join('')}</table>${o.notes ? '<div class="sm">ملاحظات: ' + esc(o.notes) + '</div>' : ''}<hr>
    <table>${R('المجموع', money(c.sub))}${c.disc ? R('خصم', '-' + money(c.disc)) : ''}${c.service ? R('خدمة', money(c.service)) : ''}${c.fee ? R('توصيل', money(c.fee)) : ''}${c.tourism ? R('ضريبة سياحة ' + S.settings.tourism + '%', money(c.tourism)) : ''}
    ${R(o.noTax ? 'بدون ضرايب' : (S.settings.vatIncluded && !c.service && !c.tourism ? 'منها ' : '') + 'قيمة مضافة ' + S.settings.vat + '%', money(c.vat))}
    ${R('الإجمالي', money(c.total), true)}
    ${c.deposit ? R('مدفوع أونلاين', '-' + money(c.deposit)) + R('المطلوب', money(c.due), true) : ''}
    ${pays ? pays.map(p => R(PAYS[p.method] || p.method, money(p.amount))).join('') : o.pay ? R('الدفع', PAYS[o.pay.method] || '') : ''}
    ${c.due <= 0 && o.status !== 'done' ? '<tr><td colspan="2" class="c"><b>** مدفوع بالكامل، متحصلش **</b></td></tr>' : ''}</table>
    <hr><div class="c">شكراً لزيارتكم</div>`;
}
// one ticket per kitchen station (set per menu section); round = only the lines added in that round
function kitchenPages(o, round) {
  const lines = o.lines.filter(l => !round || l.add === round); if (!lines.length) return [];
  const groups = {}; lines.forEach(l => { const [c] = findItem(l.id); const st = (c && c.st) || 'المطبخ'; (groups[st] = groups[st] || []).push(l); });
  const kind = o.type === 'delivery' ? 'دليفري' : o.type === 'pickup' ? 'تيك أواي / استلام' : 'ترابيزة ' + esc(o.table || '');
  return Object.entries(groups).map(([st, ls]) => `<div class="c big">${esc(st)}</div><div class="c"><b style="font-size:1.4em">#${o.no || '…'}</b> · <b>${kind}</b>${round ? '<br><b>*** إضافة على الأوردر ***</b>' : ''}<br><span class="sm">${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} · فرع ${esc(br(o.branch).n)}</span></div><hr>
    <ul class="k">${ls.map(l => `<li>${l.q} × ${lnName(l)}${l.m ? '<div class="m">+ ' + esc(modNames(l)) + '</div>' : ''}${l.note ? '<div class="n">ملاحظة: ' + esc(l.note) + '</div>' : ''}</li>`).join('')}</ul>${o.notes ? '<hr><b>ملاحظات:</b> ' + esc(o.notes) : ''}`);
}
// a branch device with "auto kitchen tickets" on prints every order (and every addition) of its branch once
let AP_INIT = false;
function autoPrintKitchen(silent) {
  if (!ME || ME.role === 'call') return;
  const bid = ME.branch || KB || (S.branches[0] || {}).id; if (!bid) return;
  let P = {}; try { P = JSON.parse(localStorage.getItem('sz-printed')) || {}; } catch (e) {}
  const quiet = silent || !AP_INIT || !DEV.autoK; AP_INIT = true;
  const pages = [], t = now();
  // also an order paid at the counter when it was made (takeaway paid up front): it still has to be cooked
  const paidNow = o => o.status === 'done' && o.src === 'pos' && o.pay && o.pay.at - o.at < 5 * 6e4 && t - o.pay.at < 10 * 6e4;
  S.orders.filter(o => o.branch === bid && o.no && (['new', 'prep'].includes(o.status) || paidNow(o))).forEach(o => {
    const base = o.id + ':0';
    if (!P[base]) { P[base] = t; for (let r = 1; r <= (o.adds || 0); r++) P[o.id + ':' + r] = t; if (!quiet) pages.push(...kitchenPages(o, 0)); return; }
    for (let r = 1; r <= (o.adds || 0); r++) { const k = o.id + ':' + r; if (!P[k]) { P[k] = t; if (!quiet) pages.push(...kitchenPages(o, r)); } }
  });
  Object.keys(P).forEach(k => { if (t - P[k] > 2 * 864e5) delete P[k]; });
  try { localStorage.setItem('sz-printed', JSON.stringify(P)); } catch (e) {}
  if (pages.length) printHTML(pages);
}
function printReceipt(o) {
  modal(`<h2>طباعة #${o.no || '…'} <button class="btn sm" data-x>✕</button></h2><div class="rcpt">${receiptHTML(o)}</div>
    <div class="row w" style="margin-top:12px"><button class="btn p grow" id="prn">طباعة الفاتورة</button>${ME.role !== 'call' ? '<button class="btn grow" id="prk">ورق المطبخ</button>' : ''}<button class="btn sm" id="prs">إعدادات الطابعة</button></div>`, m => {
    $('#prn', m).onclick = () => printHTML([receiptHTML(o)]);
    if ($('#prk', m)) $('#prk', m).onclick = () => printHTML(kitchenPages(o, 0));
    $('#prs', m).onclick = printSettings;
  });
}
function printSettings() {
  modal(`<h2>إعدادات الطباعة على الجهاز ده <button class="btn sm" data-x>✕</button></h2>
    <p class="sm mut">الإعدادات دي للجهاز ده بس، لأن كل جهاز ليه طابعته.</p>
    <label>عرض ورق الطابعة</label><div class="seg" id="ppw"><button data-w="80">80 مم</button><button data-w="58">58 مم</button></div>
    ${ME.role !== 'call' ? `<label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="pak" style="width:auto" ${DEV.autoK ? 'checked' : ''}> اطبع ورق المطبخ لوحده لما أوردر أو إضافة توصل للفرع</label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="par" style="width:auto" ${DEV.autoR ? 'checked' : ''}> اطبع الفاتورة لوحدها بعد الدفع</label>` : ''}
    <div class="note sm" style="margin-top:10px">كل قسم في المنيو تقدر تحدد هو تبع أنهي قسم في المطبخ (القلي، الشوي...) من الإعدادات ← المنيو، وكل قسم بيطلعله ورقة لوحده.<br><br>عشان الطباعة تطلع على طول من غير ما شاشة الطباعة تفتح كل مرة: خلي الطابعة الحرارية هي الطابعة الأساسية في الويندوز، وافتح السيستم من اختصار كروم مكتوب في آخره <b dir="ltr">--kiosk-printing</b>.</div>
    <div class="row" style="margin-top:12px"><button class="btn" id="ptest">طباعة تجربة</button><button class="btn p grow" data-x>تمام</button></div>`, m => {
    const seg = () => m.querySelectorAll('#ppw button').forEach(b => b.classList.toggle('on', +b.dataset.w === (DEV.paper === 58 ? 58 : 80))); seg();
    m.querySelectorAll('#ppw button').forEach(b => b.onclick = () => { DEV.paper = +b.dataset.w; saveDev(); seg(); });
    if ($('#pak', m)) $('#pak', m).onchange = e => { DEV.autoK = e.target.checked; saveDev(); if (DEV.autoK) autoPrintKitchen(true); toast(DEV.autoK ? 'ورق المطبخ هيتطبع لوحده للأوردرات الجديدة من دلوقتي.' : 'اتقفلت الطباعة التلقائية.'); };
    if ($('#par', m)) $('#par', m).onchange = e => { DEV.autoR = e.target.checked; saveDev(); };
    $('#ptest', m).onclick = () => printHTML([`<div class="c big">شرمب زون</div><div class="c">طباعة تجربة · ${DEV.paper === 58 ? 58 : 80} مم<br>${new Date().toLocaleString('ar-EG')}</div><hr><table><tr><td>1× جمبري تجربة</td><td class="l">100</td></tr></table><hr><div class="c">لو الكلام ده واضح ومتوسط، الطابعة تمام</div>`]);
  });
}

/* ---------- branch screens ---------- */
/* ---------- kitchen screen: what to cook now, and "ready" for the driver or the counter ---------- */
let KB = '';
function vKitchen(m) {
  const bid = ME.branch || KB || (S.branches[0] || {}).id; KB = bid;
  const age = o => Math.max(0, Math.round((now() - ((o.times && (o.times.prep || o.times.new)) || o.at)) / 60000));
  const act = S.orders.filter(o => o.branch === bid && (o.status === 'new' || o.status === 'prep')).sort((a, b) => a.at - b.at);
  const ready = S.orders.filter(o => o.branch === bid && o.status === 'ready' && now() - ((o.times && o.times.ready) || 0) < 30 * 60000).sort((a, b) => b.times.ready - a.times.ready);
  const kind = o => o.type === 'delivery' ? '🛵 دليفري' : o.type === 'pickup' ? '🛍 استلام من الفرع' : '🍽 ترابيزة ' + esc(o.table || '');
  m.innerHTML = `<div class="row" style="margin-bottom:12px"><h2 class="grow" style="margin:0">المطبخ · فرع ${esc(br(bid).n)} <span class="mut sm">${act.length ? act.length + ' أوردر بيتعمل' : ''}</span></h2>
    ${ME.branch ? '' : `<select id="kb" style="width:auto">${S.branches.map(b => `<option value="${b.id}" ${b.id === bid ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>`}</div>
    ${act.length ? '' : '<p class="mut" style="font-size:20px;margin:30px 0">مفيش أوردرات بتتعمل دلوقتي.</p>'}
    <div class="kgrid">${act.map(o => { const a = age(o); return `<div class="kt ${o.status} ${a >= 25 ? 'late' : ''}">
      <div class="kh"><span class="kno">#${o.no || '…'}</span><span class="kty">${kind(o)}</span><span class="kage">${a} د</span></div>
      ${o.status === 'new' ? '<div class="knew">أوردر جديد</div>' : ''}
      <ul class="kl">${o.lines.map(l => `<li><b>${l.q}×</b> ${esc(l.n)}${l.l ? ' <span class="kv">' + esc(l.l) + '</span>' : ''}${l.add ? ' <span class="addtag">إضافة</span>' : ''}${l.m ? '<div class="km">+ ' + esc(modNames(l)) + '</div>' : ''}${l.note ? '<div class="kn">' + esc(l.note) + '</div>' : ''}</li>`).join('')}</ul>
      ${o.notes ? `<div class="note">${esc(o.notes)}</div>` : ''}
      ${o.status === 'new' ? `<button class="btn p kbtn" data-kp="${o.id}">ابدأ التحضير</button>` : `<button class="btn kbtn kok" data-kr="${o.id}">✓ جاهز</button>`}
    </div>`; }).join('')}</div>
    ${ready.length ? `<h3 style="margin:22px 0 8px">جاهز (آخر نص ساعة)</h3><div class="row w">${ready.map(o => `<span class="pill kready">#${o.no || '…'} · ${o.type === 'delivery' ? 'مستني طيار' : o.type === 'pickup' ? 'مستني العميل' : 'اتقدم'} · من ${Math.round((now() - o.times.ready) / 60000)} د <button class="btn sm" data-kb="${o.id}">رجّعه</button></span>`).join('')}</div>` : ''}`;
  const find = id => S.orders.find(o => o.id === id);
  if ($('#kb', m)) $('#kb', m).onchange = e => { KB = e.target.value; render(); };
  m.querySelectorAll('[data-kp]').forEach(b => b.onclick = () => { const o = find(b.dataset.kp); if (o && o.status === 'new') setStatus(o, 'prep', 'المطبخ بدأ التحضير'); });
  m.querySelectorAll('[data-kr]').forEach(b => b.onclick = () => { const o = find(b.dataset.kr); if (o && o.status === 'prep') { setStatus(o, 'ready', 'المطبخ: جاهز'); toast('الأوردر #' + (o.no || '…') + ' جاهز' + (o.type === 'delivery' ? '، الطيار يقدر ياخده' : '')); } });
  m.querySelectorAll('[data-kb]').forEach(b => b.onclick = () => { const o = find(b.dataset.kb); if (o && o.status === 'ready') setStatus(o, 'prep', 'المطبخ رجّع الأوردر للتحضير'); });
}
setInterval(() => { if (ME && VIEW === 'kitchen' && !document.querySelector('.mask')) render(); }, 30000);
function vBranch(m) {
  const mine = S.orders.filter(o => o.branch === ME.branch && !['done', 'cancel', 'hold', 'web'].includes(o.status));
  const holds = S.orders.filter(o => o.branch === ME.branch && o.status === 'hold').length;
  m.innerHTML = `${mine.some(o => o.status === 'new') ? '<div class="alert"><b>في أوردرات جديدة وصلت!</b> اضغط "استلمت" علشان الكول سنتر يعرف إنك شغال عليها.</div>' : ''}
    <div class="row" style="margin-bottom:10px"><h2 class="grow" style="margin:0">أوردرات فرع ${esc(br(ME.branch).n)} المفتوحة</h2>${holds ? `<span class="pill">${holds} أوردر هولد مستني مقدم</span>` : ''}<button class="btn p" id="np">+ فاتورة جديدة</button></div>
    ${driversPanel(ME.branch)}${mine.length ? '' : '<p class="mut">مفيش أوردرات مفتوحة دلوقتي.</p>'}<div class="board" id="bb"></div>`;
  $('#np').onclick = () => { VIEW = 'pos'; render(); };
  const order = { new: 0, prep: 1, ready: 2, out: 3 };
  mine.sort((a, b) => order[a.status] - order[b.status] || a.at - b.at).forEach(o => $('#bb').appendChild(orderCard(o, branchActions(o))));
}
const TQ = { q: '', b: '' };
function vTrack(m) {
  const draw = () => {
    const q = TQ.q.trim(), qp = normPhone(q);
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const list = S.orders.filter(o => o.type !== 'dine' && (!['done', 'cancel'].includes(o.status) || o.at >= d0.getTime()) && (!TQ.b || o.branch === TQ.b) && (!q || String(o.no) === q || (o.cust && ((qp.length >= 3 && o.cust.phone.includes(qp)) || o.cust.n.includes(q)))));
    const cnt = k => list.filter(o => o.status === k).length;
    m.innerHTML = `<div class="row w" style="margin-bottom:10px"><h2 class="grow" style="margin:0">متابعة الأوردرات <span class="mut sm">(النهارده + المفتوح)</span></h2>
      <input id="tq" placeholder="رقم الأوردر أو موبايل العميل" style="width:260px" value="${esc(TQ.q)}">
      <select id="tb" style="width:auto"><option value="">كل الفروع</option>${S.branches.map(b => `<option value="${b.id}" ${TQ.b === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select></div>
      <div class="kpis">${[['web', 'من الموقع'], ['hold', 'هولد'], ['new', 'مستني الفرع يستلم'], ['prep', 'بيتجهز'], ['ready', 'جاهز'], ['out', 'في الطريق'], ['done', 'وصل']].map(([k, n]) => `<div class="kpi"><div class="mut sm">${n}</div><div class="v num">${cnt(k)}</div></div>`).join('')}</div>
      <div class="card" style="overflow:auto"><table><tr><th>#</th><th>العميل</th><th>الفرع</th><th>الحالة</th><th>المراحل</th><th>الطيار</th><th>المطلوب</th><th></th></tr>
      ${list.sort((a, b) => b.at - a.at).map(o => { const late = !['done', 'cancel', 'hold'].includes(o.status) && now() - o.at > 60 * 6e4; return `<tr><td class="b">${o.no}</td><td class="sm">${esc(o.cust ? o.cust.n : '')}<br>${esc(o.cust ? o.cust.phone : '')}</td><td>${esc(br(o.branch).n)}</td><td><span class="st ${o.status}">${stLabel(o)}</span>${late ? '<div class="sm" style="color:var(--bad)">متأخر ' + Math.round((now() - o.at) / 6e4) + ' د</div>' : ''}</td><td style="min-width:260px">${stepper(o) || '<span class="sm mut">' + (o.status === 'hold' ? 'مستني المقدم' : '') + '</span>'}</td><td class="sm">${o.driver ? '🛵 ' + esc(o.driver) + ((drv(o.driverId) || {}).phone ? '<br>' + esc(drv(o.driverId).phone) : '') : '—'}</td><td class="num">${o.status === 'done' ? '<span class="sm" style="color:var(--ok)">اتحصل</span>' : o.status === 'cancel' ? '—' : calc(o).due <= 0 ? '<span class="sm" style="color:var(--ok)">مدفوع أونلاين</span>' : money(calc(o).due) + (calc(o).deposit ? '<div class="sm mut">مدفوع ' + money(calc(o).deposit) + '</div>' : '')}</td><td><button class="btn sm" data-d="${o.id}">التفاصيل</button></td></tr>`; }).join('')}</table>${list.length ? '' : '<p class="mut">مفيش أوردرات.</p>'}</div>`;
    const ti = $('#tq'); ti.oninput = () => { TQ.q = ti.value; draw(); const n = $('#tq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    $('#tb').onchange = e => { TQ.b = e.target.value; draw(); };
    m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => detail(S.orders.find(o => o.id === b.dataset.d)));
  };
  draw();
}
function driversPanel(branch) {
  const ds = (S.drivers || []).filter(d => d.branch === branch && !d.off);
  if (!ds.length) return '';
  return `<div class="card" style="margin-bottom:12px"><h3>الطيارين</h3><div class="row w">${ds.map(d => { const os = S.orders.filter(o => o.driverId === d.id && o.status === 'out'); return `<span class="pill" style="padding:6px 12px;${os.length ? 'border-color:#2ec5d6;color:#5fe0ee' : ''}">🛵 ${esc(d.n)}: ${os.length ? 'في الطريق بـ ' + os.map(o => '#' + (o.no || '…')).join('، ') : 'في الفرع'}</span>`; }).join('')}</div></div>`;
}
function vLive(m) {
  let f = m._f || (m._f = { b: '' });
  const draw = () => {
    const list = S.orders.filter(o => !['done', 'cancel'].includes(o.status) && (!f.b || o.branch === f.b));
    m.innerHTML = `<div class="row w" style="margin-bottom:10px"><h2 class="grow" style="margin:0">كل الأوردرات المفتوحة</h2>
      <select id="fb" style="width:auto"><option value="">كل الفروع</option>${S.branches.map(b => `<option value="${b.id}" ${f.b === b.id ? 'selected' : ''}>${esc(b.n)} (${S.orders.filter(o => o.branch === b.id && !['done', 'cancel'].includes(o.status)).length})</option>`).join('')}</select></div>
      ${list.length ? '' : '<p class="mut">مفيش أوردرات مفتوحة.</p>'}<div class="board" id="lb"></div>`;
    $('#fb').onchange = e => { f.b = e.target.value; draw(); };
    list.sort((a, b) => a.at - b.at).forEach(o => $('#lb').appendChild(orderCard(o, o.status === 'hold' ? [['تسجيل المقدم', 'g', () => depositDialog(o)], ['فك الهولد', '', () => needSup('فك الهولد', sup => { o.status = 'new'; (o.times = o.times || {}).new = now(); o.hold.releasedBy = sup.id; log(o, 'المشرف فك الهولد من غير مقدم', sup); audit('فك هولد بدون مقدم', o, '', sup); save('order'); render(); })], ['إلغاء', 'bad', () => cancelOrder(o)]] : branchActions(o))));
  };
  draw();
}

let PD = null;
function vPos(m) {
  const branchId = ME.branch || (PD && PD.branch) || S.branches[0].id;
  PD = PD && PD.branch === branchId ? PD : { type: 'dine', table: '', lines: [], branch: branchId, name: '', phone: '' };
  const d = PD;
  m.innerHTML = `<div class="ord">
    <div class="card"><h3>فاتورة جديدة</h3>
      ${ME.branch ? `<div class="sm">فرع <b>${esc(br(ME.branch).n)}</b></div>` : `<label>الفرع</label><select id="pb">${S.branches.map(b => `<option value="${b.id}" ${b.id === d.branch ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>`}
      <label>نوع الفاتورة</label><div class="seg" id="pt"><button data-t="dine">صالة</button><button data-t="pickup">تيك أواي</button></div>
      <div id="tb"><label>رقم الترابيزة</label><input id="tn" inputmode="numeric" value="${esc(d.table)}"></div>
      <label>اسم العميل (اختياري)</label><input id="cn" value="${esc(d.name)}">
      <label>موبايل (اختياري)</label><input id="cp" inputmode="tel" value="${esc(d.phone)}">
      <label>ملاحظات للمطبخ على الأوردر كله (اختياري)</label><input id="pnt" maxlength="300" value="${esc(d.notes || '')}" placeholder="مثلاً: العيال ياكلوا الأول، طلّع الشوربة بدري">
      <div class="sm mut" style="margin-top:10px">${S.orders.filter(o => o.branch === d.branch && o.type === 'dine' && !['done', 'cancel'].includes(o.status)).map(o => 'ترابيزة ' + esc(o.table) + ' مفتوحة (#' + o.no + ')').join('<br>')}${S.orders.some(o => o.branch === d.branch && o.type === 'dine' && !['done', 'cancel'].includes(o.status)) ? '<br>لو كتبت رقم ترابيزة مفتوحة، الطلب هيتضاف على حسابها.' : ''}</div>
    </div>
    <div class="card" id="pmw"></div>
    <div class="card cartc"><h3>الفاتورة</h3><div class="cart" id="pcl"></div><div id="ptt"></div><div id="padj"></div>
      <div class="pbtns"><button class="btn g" id="popen">ابعت للمطبخ <span class="sm">(الحساب يفضل مفتوح)</span></button><button class="btn ok" id="ppay">دفع وقفل</button><button class="btn" id="pclr">مسح</button></div></div></div>`;
  const seg = () => { $('#pt').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === d.type)); $('#tb').classList.toggle('hide', d.type !== 'dine'); };
  const upd = () => { $('#pcl').innerHTML = cartLines(d, upd); $('#ptt').innerHTML = totalsHtml(d); const a = adjustButtons(d, upd); $('#padj').innerHTML = d.lines.length ? a.html : ''; a.bind($('#padj')); };
  seg(); upd(); menuWidget($('#pmw'), d, upd);
  $('#pt').querySelectorAll('button').forEach(b => b.onclick = () => { d.type = b.dataset.t; seg(); upd(); });
  if ($('#pb')) $('#pb').onchange = e => { PD = { ...d, branch: e.target.value }; render(); };
  $('#tn').oninput = e => d.table = e.target.value.trim(); $('#cn').oninput = e => d.name = e.target.value; $('#cp').oninput = e => d.phone = e.target.value; $('#pnt').oninput = e => d.notes = e.target.value;
  $('#pclr').onclick = () => { PD = null; render(); };
  let merged = false;
  const make = () => {
    if (!d.lines.length) { toast('الفاتورة فاضية.'); return null; }
    if (d.type === 'dine' && !d.table) { toast('اكتب رقم الترابيزة.'); return null; }
    if (ptsStale(d)) { d.disc = null; upd(); toast('رقم الموبايل اتغيّر، فخصم النقاط اتشال. راجع الإجمالي.'); return null; }
    const offL = d.lines.filter(l => isOff(d.branch, l.id)); if (offL.length) { toast('أصناف واقفة: ' + offL.map(l => l.n).join('، ')); return null; }
    const ot = d.type === 'dine' && openTable(d.branch, d.table); merged = !!ot;
    if (ot) { if (d.disc || d.noTax || d.noService) { toast('ترابيزة ' + d.table + ' مفتوحة. الخصم يتعمل من حسابها في "الترابيزات".'); return null; } if ((d.notes || '').trim()) ot.notes = [ot.notes, d.notes.trim()].filter(Boolean).join(' · '); addLinesTo(ot, d.lines); PD = null; toast('اتضاف على حساب ترابيزة ' + ot.table + ' (#' + (ot.no || '…') + ')'); return ot; }
    const p = normPhone(d.phone);
    const o = { id: uid(), no: ONLINE ? null : S.settings.nextNo++, at: now(), src: 'pos', type: d.type, table: d.type === 'dine' ? d.table : null, branch: d.branch, cust: d.name.trim() || p ? { n: d.name.trim() || 'عميل', phone: p } : null, lines: d.lines.map(({ key, ...l }) => l), disc: d.disc || null, noTax: d.noTax || null, noService: d.noService || null, notes: (d.notes || '').trim(), status: 'prep', times: { prep: now() }, by: ME.id, log: [] };
    o._approvals = d._approvals; flushApprovals(o); log(o, 'فاتورة من الكاشير');
    S.orders.unshift(o); PD = null; save('order'); return o;
  };
  $('#popen').onclick = () => { const o = make(); if (o) { if (!merged) toast('الفاتورة #' + o.no + ' اتبعتت وهتلاقيها في أوردرات الفرع'); render(); } };
  $('#ppay').onclick = () => { const o = make(); if (o) { render(); payDialog(o); } };
}
function vStock(m) {
  const off = S.off[ME.branch] = S.off[ME.branch] || {};
  m.innerHTML = `<h2>الأصناف الواقفة في فرع ${esc(br(ME.branch).n)}</h2><p class="mut sm">اقفل أي صنف خلص، والكول سنتر مش هيقدر يطلبه للفرع ده لحد ما ترجعه.</p>
    ${M().cats.map(c => `<div class="card" style="margin-bottom:10px"><h3>${esc(c.n)}</h3><div class="row w">${c.items.map(i => `<button class="btn sm ${off[i.id] ? 'bad' : ''}" data-o="${esc(i.id)}">${off[i.id] ? '⛔ ' : ''}${esc(i.n)}</button>`).join('')}</div></div>`).join('')}`;
  m.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const k = b.dataset.o; if (off[k]) delete off[k]; else off[k] = true; audit(off[k] ? 'إيقاف صنف' : 'رجوع صنف', null, b.textContent.replace('⛔ ', '')); save(); render(); });
}

/* ---------- history, reports, audit ---------- */
function rangeOf(f) { const d = new Date(); d.setHours(0, 0, 0, 0); const t0 = d.getTime(); return { today: [t0, Infinity], yday: [t0 - 864e5, t0], week: [t0 - 6 * 864e5, Infinity], month: [t0 - 29 * 864e5, Infinity], all: [0, Infinity] }[f]; }
function filters(f, onCh, extra = '') {
  const branchSel = ME.role === 'cash' ? '' : `<select data-f="b" style="width:auto"><option value="">كل الفروع</option>${S.branches.map(b => `<option value="${b.id}" ${f.b === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>`;
  setTimeout(() => document.querySelectorAll('[data-f]').forEach(s => s.oninput = () => { f[s.dataset.f] = s.value; onCh(); }));
  return `<div class="row w" style="margin-bottom:12px"><select data-f="r" style="width:auto">${[['today', 'النهارده'], ['yday', 'امبارح'], ['week', 'آخر 7 أيام'], ['month', 'آخر 30 يوم'], ['all', 'الكل']].map(([k, n]) => `<option value="${k}" ${f.r === k ? 'selected' : ''}>${n}</option>`).join('')}</select>${branchSel}${extra}</div>`;
}
function scoped(f) { const [a, b] = rangeOf(f.r); return S.orders.filter(o => o.at >= a && o.at < b && (ME.role === 'cash' ? o.branch === ME.branch : (!f.b || o.branch === f.b)) && (ME.role !== 'call' || o.src === 'call')); }
const HF = { r: 'today', b: '', q: '' };
function vHistory(m) {
  const draw = () => {
    const q = normPhone(HF.q) || HF.q.trim();
    const list = scoped(HF).filter(o => !q || String(o.no) === q || (o.cust && (o.cust.phone.includes(q) || o.cust.n.includes(q))));
    m.innerHTML = `<h2>سجل الأوردرات</h2>${filters(HF, draw, `<input data-f="q" placeholder="رقم أوردر أو موبايل أو اسم" style="width:260px" value="${esc(HF.q)}">`)}
      <div class="card" style="overflow:auto"><table><tr><th>#</th><th>الوقت</th><th>الفرع</th><th>النوع</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th><th>ملاحظات</th><th></th></tr>
      ${list.map(o => { const c = calc(o); return `<tr><td class="b">${o.no}</td><td class="sm">${fmtD(o.at)} ${fmtT(o.at)}</td><td>${esc(br(o.branch).n)}</td><td class="sm">${TYPES[o.type]}${o.table ? ' · ' + esc(o.table) : ''}</td><td class="sm">${o.cust ? esc(o.cust.n) + '<br>' + esc(o.cust.phone) : '—'}</td><td class="num">${money(c.total)}</td><td><span class="st ${o.status}">${stLabel(o)}</span></td><td class="sm">${[o.driver ? '🛵 ' + esc(o.driver) : '', o.disc ? 'خصم' : '', o.noTax ? 'بدون ضرايب' : '', o.noService ? 'بدون خدمة' : '', o.hold && o.hold.paid ? 'مقدم' : ''].filter(Boolean).join(' · ')}</td><td><button class="btn sm" data-d="${o.id}">عرض</button></td></tr>`; }).join('')}</table>${list.length ? '' : '<p class="mut">مفيش أوردرات في الفترة دي.</p>'}</div>`;
    m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => detail(S.orders.find(o => o.id === b.dataset.d)));
    const qi = m.querySelector('[data-f="q"]'); if (document.activeElement !== qi && HF.q) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
  };
  draw();
}
const RF = { r: 'today', b: '' };
function vReports(m) {
  const draw = () => {
    const all = scoped(RF), done = all.filter(o => o.status === 'done'), cs = done.map(o => [o, calc(o)]);
    const sum = f => cs.reduce((s, x) => s + f(x), 0);
    const sales = sum(([, c]) => c.total), byType = t => cs.filter(([o]) => o.type === t);
    const byBranch = S.branches.map(b => { const x = cs.filter(([o]) => o.branch === b.id); return { b, n: x.length, v: x.reduce((s, [, c]) => s + c.total, 0) }; });
    const maxB = Math.max(1, ...byBranch.map(x => x.v));
    const items = {}; done.forEach(o => o.lines.forEach(l => { const k = l.n + (l.l ? ' (' + l.l + ')' : ''); items[k] = items[k] || { q: 0, v: 0 }; items[k].q += l.q; items[k].v += l.q * l.p; }));
    const top = Object.entries(items).sort((a, b) => b[1].q - a[1].q).slice(0, 10);
    const pay = {}; cs.forEach(([o, c]) => { const parts = payParts(o); if (parts.length) parts.forEach(p => { pay[p.method] = (pay[p.method] || 0) + p.amount; }); else pay.cash = (pay.cash || 0) + c.due; if (c.deposit) pay[o.hold.method] = (pay[o.hold.method] || 0) + c.deposit; });
    const users = {}; cs.forEach(([o, c]) => { const k = o.pay ? o.pay.by : o.by; users[k] = users[k] || { n: 0, v: 0 }; users[k].n++; users[k].v += c.total; });
    m.innerHTML = `<div class="row"><h2 class="grow">التقارير ${ME.role === 'cash' ? '· فرع ' + esc(br(ME.branch).n) : ''}</h2><button class="btn sm" onclick="window.print()">طباعة</button></div>${filters(RF, draw)}
      <div class="kpis">
        <div class="kpi"><div class="mut sm">صافي المبيعات</div><div class="v num">${money(sales)}</div></div>
        <div class="kpi"><div class="mut sm">عدد الأوردرات المقفولة</div><div class="v num">${done.length}</div></div>
        <div class="kpi"><div class="mut sm">متوسط الأوردر</div><div class="v num">${money(done.length ? sales / done.length : 0)}</div></div>
        <div class="kpi"><div class="mut sm">قيمة مضافة</div><div class="v num">${money(sum(([, c]) => c.vat))}</div></div>
        <div class="kpi"><div class="mut sm">ضريبة سياحة</div><div class="v num">${money(sum(([, c]) => c.tourism))}</div></div>
        <div class="kpi"><div class="mut sm">خدمة</div><div class="v num">${money(sum(([, c]) => c.service))}</div></div>
        <div class="kpi"><div class="mut sm">مصاريف توصيل</div><div class="v num">${money(sum(([, c]) => c.fee))}</div></div>
        <div class="kpi"><div class="mut sm">الخصومات</div><div class="v num">${money(sum(([, c]) => c.disc))}</div><div class="sm mut">${cs.filter(([, c]) => c.disc).length} فاتورة</div></div>
        <div class="kpi"><div class="mut sm">فواتير بدون ضرايب / خدمة</div><div class="v num">${done.filter(o => o.noTax).length} / ${done.filter(o => o.noService).length}</div></div>
        <div class="kpi"><div class="mut sm">ملغي</div><div class="v num">${all.filter(o => o.status === 'cancel' && !o.merged).length}</div></div>
        <div class="kpi"><div class="mut sm">مفتوح / هولد</div><div class="v num">${all.filter(o => !['done', 'cancel'].includes(o.status)).length}</div></div>
      </div>
      <div class="grid2">
        <div class="card"><h3>حسب نوع الأوردر</h3><table><tr><th>النوع</th><th>العدد</th><th>المبيعات</th></tr>${Object.keys(TYPES).map(t => `<tr><td>${TYPES[t]}</td><td>${byType(t).length}</td><td class="num">${money(byType(t).reduce((s, [, c]) => s + c.total, 0))}</td></tr>`).join('')}
          <tr><td>منها من الكول سنتر</td><td>${cs.filter(([o]) => o.src === 'call').length}</td><td class="num">${money(cs.filter(([o]) => o.src === 'call').reduce((s, [, c]) => s + c.total, 0))}</td></tr></table></div>
        ${ME.role === 'cash' ? '' : `<div class="card"><h3>حسب الفرع</h3><table>${byBranch.map(x => `<tr><td style="width:90px">${esc(x.b.n)}</td><td><div class="bar" style="width:${x.v / maxB * 100}%"></div></td><td class="num" style="width:110px">${money(x.v)} <span class="mut sm">(${x.n})</span></td></tr>`).join('')}</table></div>`}
        <div class="card"><h3>طرق الدفع</h3><table>${Object.entries(pay).map(([k, v]) => `<tr><td>${PAYS[k] || k}</td><td class="num">${money(v)}</td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'}</table></div>
        <div class="card"><h3>الطيارين</h3><table><tr><th>الطيار</th><th>أوردرات وصلت</th><th>اتحصل منه</th><th>متوسط وقت التوصيل</th></tr>${(() => { const g = {}; cs.filter(([o]) => o.type === 'delivery' && o.driver).forEach(([o, c]) => { const k = o.driver; g[k] = g[k] || { n: 0, v: 0, t: 0, tn: 0 }; g[k].n++; g[k].v += c.due; if (o.times && o.times.out && o.times.done) { g[k].t += o.times.done - o.times.out; g[k].tn++; } }); return Object.entries(g).map(([k, v]) => `<tr><td>🛵 ${esc(k)}</td><td>${v.n}</td><td class="num">${money(v.v)}</td><td>${v.tn ? Math.round(v.t / v.tn / 6e4) + ' د' : '—'}</td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'; })()}</table></div>
        <div class="card"><h3>حسب الموظف</h3><table><tr><th>الموظف</th><th>فواتير</th><th>مبيعات</th></tr>${Object.entries(users).map(([k, v]) => `<tr><td>${esc(user(k).n)}</td><td>${v.n}</td><td class="num">${money(v.v)}</td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'}</table></div>
        <div class="card"><h3>أكتر الأصناف مبيعاً</h3><table><tr><th>الصنف</th><th>الكمية</th><th>القيمة</th></tr>${top.map(([n, v]) => `<tr><td class="sm">${esc(n)}</td><td>${v.q}</td><td class="num">${money(v.v)}</td></tr>`).join('') || '<tr><td class="mut">—</td></tr>'}</table></div>
      </div>`;
  };
  draw();
}
const AF = { r: 'week', b: '' };
function vAudit(m) {
  const draw = () => {
    const [a, b] = rangeOf(AF.r);
    const list = S.audit.filter(x => x.at >= a && x.at < b && (!AF.b || x.branch === AF.b) && x.action !== 'دخول');
    m.innerHTML = `<h2>سجل الموافقات والعمليات الحساسة</h2>${filters(AF, draw)}<div class="card" style="overflow:auto"><table><tr><th>الوقت</th><th>العملية</th><th>أوردر</th><th>الفرع</th><th>وافق / عمل</th><th>التفاصيل</th></tr>
      ${list.map(x => `<tr><td class="sm">${fmtD(x.at)} ${fmtT(x.at)}</td><td class="b">${esc(x.action)}</td><td>${(() => { const no = x.order || (x.oid && (S.orders.find(o => o.id === x.oid) || {}).no); return no ? '#' + no : '—'; })()}</td><td>${x.branch ? esc(br(x.branch).n) : '—'}</td><td>${esc(user(x.user).n)}</td><td class="sm">${esc(x.details)}</td></tr>`).join('')}</table>${list.length ? '' : '<p class="mut">مفيش عمليات في الفترة دي.</p>'}</div>`;
  };
  draw();
}

/* ---------- customers ---------- */
let CQ = '';
function vCustomers(m) {
  const draw = () => {
    const q = CQ.trim(), qp = normPhone(q);
    const list = S.customers.filter(c => !q || (qp && c.phone.includes(qp)) || c.n.includes(q)).slice(0, 100);
    m.innerHTML = `<div class="row w" style="margin-bottom:12px"><h2 class="grow" style="margin:0">العملاء <span class="mut sm">(${S.customers.length})</span></h2><input id="cq" placeholder="ابحث برقم الموبايل أو الاسم" style="width:300px" value="${esc(CQ)}"></div>
      <div class="card" style="overflow:auto"><table><tr><th>الاسم</th><th>الموبايل</th><th>العناوين</th><th>الأوردرات</th><th>آخر أوردر</th><th></th></tr>
      ${list.map(c => { const os = S.orders.filter(o => o.cust && o.cust.phone === c.phone); return `<tr><td class="b">${esc(c.n)}</td><td class="num">${esc(c.phone)}</td><td class="sm">${c.addrs.map(a => esc((area(a.area) || {}).n || '') + ' · ' + esc(a.text)).join('<br>') || '—'}</td><td>${os.length}</td><td class="sm">${os[0] ? fmtD(os[0].at) : '—'}</td><td class="row"><button class="btn sm" data-ce="${c.phone}">فتح</button><button class="btn sm p" data-co="${c.phone}">أوردر جديد</button></td></tr>`; }).join('')}</table>${list.length ? '' : '<p class="mut">مفيش عميل بالبيانات دي.</p>'}</div>`;
    const qi = $('#cq'); qi.oninput = () => { CQ = qi.value; draw(); const n = $('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    m.querySelectorAll('[data-ce]').forEach(b => b.onclick = () => custDialog(cust(b.dataset.ce), draw));
    m.querySelectorAll('[data-co]').forEach(b => b.onclick = () => { const c = cust(b.dataset.co); CD = newCallDraft(); CD.phone = c.phone; CD.name = c.n; VIEW = 'call'; render(); });
  };
  draw();
}
function custDialog(c, after) {
  const os = S.orders.filter(o => o.cust && o.cust.phone === c.phone);
  const areaSel = v => `<select data-k="area">${S.areas.map(a => `<option value="${a.id}" ${a.id === v ? 'selected' : ''}>${esc(a.n)} (فرع ${esc(br(a.branch).n)})</option>`).join('')}</select>`;
  modal(`<h2>${esc(c.n)} <button class="btn sm" data-x>✕</button></h2>
    <label>الاسم</label><input id="xn" value="${esc(c.n)}">
    <label>ملاحظة على العميل (بتظهر للكول سنتر)</label><input id="xo" value="${esc(c.note || '')}" placeholder="مثلاً: بيحب الأكل حار، العمارة من غير أسانسير">
    <h3 style="margin-top:12px">العناوين</h3><div id="xa">${c.addrs.map((a, i) => `<div class="card" style="padding:8px;margin-bottom:6px" data-i="${i}">${areaSel(a.area)}<input data-k="text" value="${esc(a.text)}" style="margin-top:6px"><button class="btn sm bad" data-del="${i}" style="margin-top:6px">حذف العنوان</button></div>`).join('')}</div>
    <button class="btn sm" id="xadd">+ عنوان جديد</button>
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="xs">حفظ</button></div>
    <h3 style="margin-top:14px">آخر الأوردرات (${os.length})</h3><table>${os.slice(0, 10).map(o => `<tr><td>#${o.no || '…'}</td><td class="sm">${fmtD(o.at)}</td><td class="sm">${esc(br(o.branch).n)}</td><td class="num">${money(calc(o).total)}</td><td><span class="st ${o.status}">${ST[o.status]}</span></td></tr>`).join('')}</table>`, mk => {
    $('#xadd', mk).onclick = () => { const div = document.createElement('div'); div.className = 'card'; div.style.cssText = 'padding:8px;margin-bottom:6px'; div.dataset.i = 'n'; div.innerHTML = areaSel(S.areas[0].id) + '<input data-k="text" placeholder="العنوان بالتفصيل" style="margin-top:6px">'; $('#xa', mk).appendChild(div); };
    mk.querySelectorAll('[data-del]').forEach(b => b.onclick = () => b.parentElement.remove());
    $('#xs', mk).onclick = () => {
      const n = $('#xn', mk).value.trim(); if (n.length < 2) return toast('اكتب الاسم.');
      c.n = n; c.note = $('#xo', mk).value.trim();
      c.addrs = [...mk.querySelectorAll('#xa [data-i]')].map(el => ({ area: $('[data-k="area"]', el).value, text: $('[data-k="text"]', el).value.trim() })).filter(a => a.text.length >= 3);
      save(); close(); toast('اتحفظت بيانات العميل.'); after && after();
    };
  });
}

/* ---------- menu editor ---------- */
let MCAT = null, MDRAFT = null, MBASE = '';
// The editor works on a draft copy of the menu: nothing reaches the call center or the branches until "حفظ المنيو",
// and what is typed is copied into the draft as it is typed, so a screen refresh never loses it.
/* dish photos: kept on the server (sz_photos), the menu item only holds a version (i.ph) */
const photoUrl = i => !i || !i.ph ? '' : ONLINE ? `${SB.url}/rest/v1/rpc/sz_photo?id=${encodeURIComponent(i.id)}&v=${encodeURIComponent(i.ph)}&apikey=${encodeURIComponent(SB.key)}` : (i.pimg || '');
async function shrinkPhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('not_image');
  const bmp = await createImageBitmap(file), k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  let url = cv.toDataURL('image/webp', 0.8); if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.85);
  return url;
}
const brPhotoUrl = b => !b || !b.ph ? '' : ONLINE ? `${SB.url}/rest/v1/rpc/sz_photo?id=${encodeURIComponent('br-' + b.id)}&v=${encodeURIComponent(b.ph)}&apikey=${encodeURIComponent(SB.key)}` : (b.pimg || '');
const menuDirty = () => !!MDRAFT && JSON.stringify(MDRAFT) !== MBASE;
function vMenuAdmin(ab) {
  if (!MDRAFT || (!menuDirty() && MBASE !== JSON.stringify(S.menu))) { MBASE = JSON.stringify(S.menu); MDRAFT = JSON.parse(MBASE); }
  const cats = MDRAFT.cats;
  if (!cats.some(c => c.id === MCAT)) MCAT = cats[0] && cats[0].id;
  const c = cats.find(c => c.id === MCAT);
  const dirty = menuDirty();
  ab.innerHTML = `<div class="row w" style="margin-bottom:10px"><label style="margin:0">أقسام المطبخ <span class="mut sm">(كل قسم بتطلعله ورقة لوحده)</span></label><input id="mst" class="grow" value="${esc((MDRAFT.st || []).join('، '))}" placeholder="مثلاً: القلي، الشوي، السلطات والمشروبات"></div>
    <div class="row w" style="margin-bottom:10px"><div class="cats grow" style="margin:0">${cats.map(x => `<button class="btn sm ${x.id === MCAT ? 'on' : ''}" data-mc="${x.id}">${esc(x.n)} <span class="mut">${x.items.length}</span></button>`).join('')}</div><button class="btn sm" id="ncat">+ قسم جديد</button></div>
    ${dirty ? '<div class="alert" id="mdirty"><b>فيه تعديلات لسه متحفظتش.</b> دوس "حفظ المنيو" عشان تظهر عند الكول سنتر والفروع والموقع. <button class="btn sm" id="mundo">إلغاء التعديلات</button></div>' : ''}
    ${c ? `<div class="card"><div class="row w"><label style="margin:0">اسم القسم</label><input id="cn" value="${esc(c.n)}" style="width:220px"><label style="margin:0">أسماء الأحجام <span class="mut">(لو الصنف ليه أكتر من سعر، افصل بفاصلة: صغير، كبير)</span></label><input id="cv" value="${esc(c.vl.join('، '))}" style="width:200px"><button class="btn sm bad" id="dcat">حذف القسم</button></div>
      <div class="row w" style="margin-top:8px"><label style="margin:0">قسم المطبخ (للطباعة)</label><select id="cst" style="width:auto"><option value="">المطبخ</option>${(MDRAFT.st || []).map(x => `<option ${c.st === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        <label style="margin:0">إضافات لكل أصناف القسم</label><input id="cx" class="grow" value="${esc(modsStr(c.x))}" placeholder="مثلاً: صوص زيادة +15، من غير ثوم، حار زيادة"></div>
      <table style="margin-top:12px"><tr><th style="width:24%">الصنف</th><th>المكونات والإضافات</th><th style="width:16%">السعر${c.vl.length > 1 ? ' (' + esc(c.vl.join(' / ')) + ')' : ''}</th><th style="width:70px">متاح</th><th style="width:60px"></th></tr>
      ${c.items.map(i => `<tr data-mi="${esc(i.id)}"><td><input data-k="n" value="${esc(i.n)}" placeholder="اسم الصنف"><div class="phc">${i.ph ? `<img class="mth" src="${esc(photoUrl(i))}" alt="" loading="lazy">` : ''}<label class="btn sm phb">📷 ${i.ph ? 'غيّر' : 'صورة'}<input type="file" accept="image/*" data-up="${esc(i.id)}" hidden></label>${i.ph ? `<button class="btn sm" data-unph="${esc(i.id)}">شيل</button>` : ''}</div></td><td><textarea data-k="d" rows="1" placeholder="مثلاً: جمبري + زبدة + ثوم + أرز صيادية">${esc(i.d || '')}</textarea><input data-k="x" class="sm" style="margin-top:4px" value="${esc(modsStr(i.x))}" placeholder="إضافات للصنف ده بس (اختياري): جبنة +20، من غير بصل"></td><td><input data-k="p" inputmode="decimal" value="${esc(i.p.filter(x => x > 0).join(' / '))}" class="num" placeholder="${c.vl.length > 1 ? '165 / 220' : '250'}"></td><td><input type="checkbox" data-k="on" style="width:auto" ${i.off ? '' : 'checked'}></td><td><button class="btn sm bad" data-del="${esc(i.id)}">حذف</button></td></tr>`).join('')}</table>
      <div class="row w" style="margin-top:12px"><button class="btn" id="nit">+ صنف جديد</button><button class="btn g grow" id="smenu">حفظ المنيو</button></div>
      <p class="sm mut">الإضافات: افصل بينها بفاصلة، واكتب السعر بعد علامة + (اللي من غير سعر ببلاش). لما الكاشير أو الكول سنتر يختار الصنف هتظهرله يختار منها، وهتتكتب في ورقة المطبخ والفاتورة.<br>"متاح" بيقفل الصنف في كل الفروع. لقفله في فرع واحد بس، الكاشير يستخدم "الأصناف الواقفة". الأسعار شاملة القيمة المضافة لو كده متظبط في الإعدادات.</p></div>` : '<p class="mut">مفيش أقسام. ضيف قسم.</p>'}`;
  const prices = t => toLatin(t).split(/[\/،,]/).map(x => +x.trim() || 0);
  const collect = () => {
    const st = $('#mst', ab).value.split(/[،,]/).map(x => x.trim()).filter(Boolean).slice(0, 12); if (st.length) MDRAFT.st = st; else delete MDRAFT.st;
    if (!c) return;
    c.n = $('#cn', ab).value.trim() || c.n;
    c.vl = $('#cv', ab).value.split(/[،,]/).map(x => x.trim()).filter(Boolean);
    const cx = parseMods($('#cx', ab).value); if (cx.length) c.x = cx; else delete c.x;
    const cst = $('#cst', ab).value; if (cst) c.st = cst; else delete c.st;
    ab.querySelectorAll('[data-mi]').forEach(r => {
      const i = c.items.find(i => i.id === r.dataset.mi); if (!i) return;
      i.n = $('[data-k="n"]', r).value.trim(); i.d = $('[data-k="d"]', r).value.trim(); i.p = prices($('[data-k="p"]', r).value);
      const ix = parseMods($('[data-k="x"]', r).value); if (ix.length) i.x = ix; else delete i.x;
      if ($('[data-k="on"]', r).checked) delete i.off; else i.off = true;
    });
  };
  // show the "not saved yet" banner without re-drawing the form: a re-draw on blur would swallow the click on "حفظ المنيو"
  const bindUndo = () => { if ($('#mundo', ab)) $('#mundo', ab).onclick = () => sure('تلغي كل التعديلات اللي متحفظتش؟', () => { MDRAFT = null; MBASE = ''; render(); }); };
  const showDirty = () => { if ($('#mdirty', ab) || !menuDirty()) return; const row = $('#ncat', ab).closest('.row'); row.insertAdjacentHTML('afterend', '<div class="alert" id="mdirty"><b>فيه تعديلات لسه متحفظتش.</b> دوس "حفظ المنيو" عشان تظهر عند الكول سنتر والفروع والموقع. <button class="btn sm" id="mundo">إلغاء التعديلات</button></div>'); bindUndo(); };
  ab.addEventListener('input', () => collect()); ab.addEventListener('change', () => { collect(); showDirty(); });
  ab.querySelectorAll('[data-mc]').forEach(b => b.onclick = () => { collect(); MCAT = b.dataset.mc; render(); });
  $('#mst', ab).onchange = () => { collect(); const sel = $('#cst', ab); if (sel && c) { sel.innerHTML = '<option value="">المطبخ</option>' + (MDRAFT.st || []).map(x => `<option ${c.st === x ? 'selected' : ''}>${esc(x)}</option>`).join(''); collect(); } showDirty(); };
  $('#ncat').onclick = () => { collect(); ask('اسم القسم الجديد', '', n => { if (!n) return; const id = 'c' + uid(); MDRAFT.cats.push({ id, n, vl: [], items: [] }); MCAT = id; render(); }); };
  bindUndo();
  if (!c) return;
  $('#dcat').onclick = () => { collect(); sure(`تحذف قسم "${c.n}" وكل أصنافه (${c.items.length})؟`, () => { MDRAFT.cats = MDRAFT.cats.filter(x => x !== c); render(); }); };
  $('#nit').onclick = () => { collect(); c.items.push({ id: c.id + ':' + uid(), n: '', p: [], d: '' }); render(); const rows = $('#ab').querySelectorAll('[data-mi]'); const last = rows[rows.length - 1]; last && $('[data-k="n"]', last).focus(); };
  ab.querySelectorAll('[data-up]').forEach(inp => inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return; collect();
    const it = c.items.find(x => x.id === inp.dataset.up); if (!it) return;
    const lab = inp.closest('label'); lab.firstChild.textContent = '⏳ بيرفع... ';
    try {
      const url = await shrinkPhoto(f), mime = url.slice(5, url.indexOf(';'));
      if (ONLINE) it.ph = await rpc('sz_photo_put', { p_token: TOKEN, p_id: it.id, p_data: url.slice(url.indexOf(',') + 1), p_mime: mime });
      else { it.pimg = url; it.ph = uid(); }
      toast('الصورة اترفعت. دوس "حفظ المنيو" عشان تظهر على الموقع.');
    } catch (e) { toast(e.code === 'too_big' ? 'الصورة كبيرة أوي.' : e.message === 'not_image' ? 'الملف ده مش صورة.' : 'الصورة مترفعتش. جرب تاني.'); }
    render();
  });
  ab.querySelectorAll('[data-unph]').forEach(b => b.onclick = () => { collect(); const it = c.items.find(x => x.id === b.dataset.unph); if (it) { delete it.ph; delete it.pimg; } render(); });
  ab.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { collect(); const i = c.items.find(i => i.id === b.dataset.del); sure(`تحذف "${i.n || 'الصنف'}" من المنيو؟`, () => { c.items = c.items.filter(x => x !== i); render(); }); });
  $('#smenu').onclick = () => {
    collect();
    // a row left completely empty is just dropped
    MDRAFT.cats.forEach(x => { x.items = x.items.filter(i => i.n || i.d || i.p.some(v => v > 0)); });
    for (const x of MDRAFT.cats) for (const i of x.items) {
      if (!i.n) { MCAT = x.id; render(); return toast(`في قسم "${x.n}" صنف من غير اسم.`); }
      if (!i.p.some(v => v > 0)) { MCAT = x.id; render(); return toast(`الصنف "${i.n}" في قسم "${x.n}" محتاج سعر.`); }
    }
    // someone else saved the menu while this draft was open: keep the items and sections they added
    if (MBASE && JSON.stringify(S.menu) !== MBASE) {
      const base = JSON.parse(MBASE), ids = n => new Set(n.cats.flatMap(x => x.items.map(i => i.id))), bIds = ids(base), dIds = ids(MDRAFT);
      S.menu.cats.forEach(sc => {
        if (!base.cats.some(x => x.id === sc.id) && !MDRAFT.cats.some(x => x.id === sc.id)) { MDRAFT.cats.push(JSON.parse(JSON.stringify(sc))); return; }
        const dc = MDRAFT.cats.find(x => x.id === sc.id); if (!dc) return;
        sc.items.forEach(i => { if (!bIds.has(i.id) && !dIds.has(i.id)) dc.items.push(JSON.parse(JSON.stringify(i))); });
      });
    }
    const was = JSON.parse(JSON.stringify(S.menu)), names = n => n.cats.flatMap(x => x.items.map(i => i.id));
    const added = names(MDRAFT).filter(id => !names(was).includes(id)).length, removed = names(was).filter(id => !names(MDRAFT).includes(id)).length;
    S.menu = JSON.parse(JSON.stringify(MDRAFT)); MBASE = JSON.stringify(S.menu);
    audit('تعديل المنيو', null, [added && ('إضافة ' + added + ' صنف'), removed && ('حذف ' + removed + ' صنف')].filter(Boolean).join('، ') || 'تعديل أسعار/أسماء');
    save(); toast('اتحفظ المنيو، وظهر عند الكول سنتر والفروع والموقع.'); render();
  };
}

/* ---------- cashier shift: opening cash, drawer moves, blind count at close, difference per payment method ---------- */
const myShift = () => ME && (S.shifts || []).find(x => x.by === ME.id && !x.closed);
const PKEYS = Object.keys(PAYS);
function shiftCalc(sh) {
  const pay = {}; PKEYS.forEach(k => pay[k] = 0); let n = 0, total = 0;
  S.orders.forEach(o => { if (o.status === 'done' && o.pay && o.pay.shift === sh.id) { n++; total += o.pay.amount || 0; payParts(o).forEach(p => { pay[p.method] = (pay[p.method] || 0) + p.amount; }); } });
  const moves = (sh.moves || []).reduce((t, x) => t + (x.kind === 'in' ? x.amt : -x.amt), 0);
  const exp = { ...pay, cash: Math.round(((sh.float || 0) + pay.cash + moves) * 100) / 100 };
  return { pay, n, total, moves, exp };
}
function openShiftDialog(after) {
  if (myShift()) return after && after();
  modal(`<h2>بداية الوردية <button class="btn sm" data-x>✕</button></h2>
    <p class="sm mut">قبل ما تحصّل فلوس لازم تفتح الوردية. عِد الفكة اللي في الدرج دلوقتي واكتبها.</p>
    <label>الفلوس اللي في الدرج (الفكة)</label><input id="sfl" type="text" inputmode="decimal" value="0">
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="sok">افتح الوردية</button></div>`, m => {
    setTimeout(() => $('#sfl', m).select(), 30);
    $('#sok', m).onclick = () => {
      const f = +toLatin($('#sfl', m).value); if (!(f >= 0)) return toast('اكتب المبلغ.');
      if (myShift()) { close(); return after && after(); }
      const sh = { id: uid(), branch: ME.branch || null, by: ME.id, n: ME.n, openAt: now(), float: f, moves: [], closed: false };
      (S.shifts = S.shifts || []).push(sh); audit('فتح وردية', null, 'فكة ' + money(f) + ' ج'); save(); close(); toast('الوردية اتفتحت.'); after ? after() : render();
    };
  });
}
function shiftReportHTML(sh) {
  const r = sh.closed ? { exp: sh.exp, n: sh.nOrders, total: sh.total } : shiftCalc(sh);
  const row = (t, v) => `<tr><td>${t}</td><td class="l">${v}</td></tr>`;
  return `<div class="c"><b style="font-size:1.3em">تقرير وردية</b><br>فرع ${esc(br(sh.branch).n || '—')}<br>${esc(user(sh.by).n || sh.n || '')}</div><hr>
    <table>${row('فتح', new Date(sh.openAt).toLocaleString('ar-EG'))}${sh.closeAt ? row('قفل', new Date(sh.closeAt).toLocaleString('ar-EG')) : ''}${row('الفكة', money(sh.float))}${row('عدد الفواتير', r.n)}${row('إجمالي المبيعات', money(r.total))}</table><hr>
    ${(sh.moves || []).length ? '<b>حركات الدرج</b><table>' + sh.moves.map(x => row((x.kind === 'in' ? '+ ' : '- ') + esc(x.why), money(x.amt))).join('') + '</table><hr>' : ''}
    <table><tr><td><b>الطريقة</b></td><td class="l"><b>المفروض</b></td>${sh.closed ? '<td class="l"><b>الفعلي</b></td><td class="l"><b>الفرق</b></td>' : ''}</tr>
    ${PKEYS.map(k => `<tr><td>${PAYS[k]}</td><td class="l">${money(r.exp[k] || 0)}</td>${sh.closed ? `<td class="l">${money(sh.counted[k] || 0)}</td><td class="l">${money(sh.diff[k] || 0)}</td>` : ''}</tr>`).join('')}</table>
    ${sh.note ? '<hr>ملاحظة: ' + esc(sh.note) : ''}<hr><div class="c sm">توقيع الكاشير ............ توقيع المشرف ............</div>`;
}
function closeShiftDialog(sh) {
  const openT = S.orders.filter(o => o.branch === sh.branch && o.type === 'dine' && !['done', 'cancel'].includes(o.status)).length;
  modal(`<h2>قفل الوردية <button class="btn sm" data-x>✕</button></h2>
    <p class="sm mut">عِد الفلوس اللي في الدرج، واكتب إجمالي الفيزا من ماكينة الفيزا، والتحويلات اللي وصلت. السيستم هيقولك الفرق بعد ما تكتب.</p>
    ${openT ? `<div class="note sm">فيه ${openT} ترابيزة لسه مفتوحة. حسابها هيتحصل في الوردية اللي جاية.</div>` : ''}
    ${PKEYS.map(k => `<label>${k === 'cash' ? 'الكاش اللي في الدرج (مع الفكة)' : PAYS[k]}</label><input data-cnt="${k}" type="text" inputmode="decimal" placeholder="0">`).join('')}
    <label>ملاحظة (اختياري)</label><input id="snote">
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="scalc">احسب الفرق</button></div><div id="sres"></div>`, m => {
    setTimeout(() => m.querySelector('[data-cnt]').focus(), 30);
    $('#scalc', m).onclick = () => {
      const counted = {}; PKEYS.forEach(k => counted[k] = Math.round((+toLatin(m.querySelector(`[data-cnt="${k}"]`).value) || 0) * 100) / 100);
      const r = shiftCalc(sh), diff = {}; PKEYS.forEach(k => diff[k] = Math.round((counted[k] - (r.exp[k] || 0)) * 100) / 100);
      const col = v => Math.abs(v) < 0.01 ? 'var(--ok)' : v < 0 ? 'var(--bad)' : 'var(--gold)';
      $('#sres', m).innerHTML = `<table style="margin-top:12px"><tr><th>الطريقة</th><th>المفروض</th><th>الفعلي</th><th>الفرق</th></tr>${PKEYS.map(k => `<tr><td>${PAYS[k]}</td><td class="num">${money(r.exp[k] || 0)}</td><td class="num">${money(counted[k])}</td><td class="num b" style="color:${col(diff[k])}">${diff[k] > 0 ? '+' : ''}${money(diff[k])}${Math.abs(diff[k]) < 0.01 ? ' ✓' : diff[k] < 0 ? ' عجز' : ' زيادة'}</td></tr>`).join('')}</table>
        <p class="sm mut">${r.n} فاتورة في الوردية · الفكة ${money(sh.float)} · حركات الدرج ${money(r.moves)}</p>
        <div class="row" style="margin-top:10px"><button class="btn" id="sback">أعد العد</button><button class="btn ok grow" id="sdone">اقفل الوردية واطبع التقرير</button></div>`;
      m.querySelectorAll('[data-cnt]').forEach(e => e.disabled = true);
      $('#sback', m).onclick = () => { m.querySelectorAll('[data-cnt]').forEach(e => e.disabled = false); $('#sres', m).innerHTML = ''; };
      $('#sdone', m).onclick = () => {
        const fresh = shiftCalc(sh);
        Object.assign(sh, { closed: true, closeAt: now(), counted, exp: fresh.exp, diff: {}, nOrders: fresh.n, total: Math.round(fresh.total * 100) / 100, note: $('#snote', m).value.trim() });
        PKEYS.forEach(k => sh.diff[k] = Math.round((counted[k] - (fresh.exp[k] || 0)) * 100) / 100);
        const bad = PKEYS.filter(k => Math.abs(sh.diff[k]) >= 0.01);
        audit('قفل وردية', null, bad.length ? bad.map(k => PAYS[k] + ' ' + (sh.diff[k] > 0 ? '+' : '') + money(sh.diff[k])).join('، ') : 'مفيش فرق');
        save(); close(); printHTML([shiftReportHTML(sh)]); toast(bad.length ? 'الوردية اتقفلت وفيها فرق، المشرف هيشوفه.' : 'الوردية اتقفلت ومفيش فرق.'); render();
      };
    };
  });
}
function drawerMove(sh, kind) {
  modal(`<h2>${kind === 'in' ? 'إضافة فلوس للدرج' : 'مصروف / سحب من الدرج'} <button class="btn sm" data-x>✕</button></h2>
    <label>المبلغ</label><input id="mva" type="text" inputmode="decimal"><label>السبب</label><input id="mvw" placeholder="${kind === 'in' ? 'مثلاً: فكة زيادة' : 'مثلاً: شراء ليمون، توريد للخزنة'}">
    <div class="row" style="margin-top:12px"><button class="btn p grow" id="mvok">تمام</button></div>`, m => {
    setTimeout(() => $('#mva', m).focus(), 30);
    $('#mvok', m).onclick = () => {
      const a = +toLatin($('#mva', m).value), w = $('#mvw', m).value.trim();
      if (!(a > 0)) return toast('اكتب المبلغ.'); if (!w) return toast('اكتب السبب.');
      (sh.moves = sh.moves || []).push({ at: now(), kind, amt: a, why: w, by: ME.id });
      audit(kind === 'in' ? 'إضافة للدرج' : 'سحب من الدرج', null, money(a) + ' ج · ' + w); save(); close(); render();
    };
  });
}
const SF = { r: 'today', b: '' };
function vShift(m) {
  const sh = myShift(), boss = ME.role === 'sup' || ME.role === 'admin';
  let mine = '';
  if (sh) {
    const r = shiftCalc(sh);
    mine = `<div class="card" style="max-width:720px"><div class="row"><h3 class="grow">ورديتك مفتوحة من ${fmtT(sh.openAt)} <span class="mut sm">${fmtD(sh.openAt)}</span></h3></div>
      <div class="kpis"><div class="kpi"><div class="mut sm">الفكة</div><div class="v num">${money(sh.float)}</div></div><div class="kpi"><div class="mut sm">فواتير اتحصلت</div><div class="v num">${r.n}</div></div>${boss ? `<div class="kpi"><div class="mut sm">الكاش المفروض</div><div class="v num">${money(r.exp.cash)}</div></div>` : ''}</div>
      ${(sh.moves || []).length ? `<table style="margin-top:8px"><tr><th>الوقت</th><th>الحركة</th><th>المبلغ</th></tr>${sh.moves.map(x => `<tr><td class="num sm">${fmtT(x.at)}</td><td>${x.kind === 'in' ? 'إضافة' : 'سحب'} · ${esc(x.why)}</td><td class="num">${money(x.amt)}</td></tr>`).join('')}</table>` : ''}
      <div class="row w" style="margin-top:12px"><button class="btn" id="mvout">مصروف / سحب من الدرج</button><button class="btn" id="mvin">إضافة للدرج</button><button class="btn bad grow" id="shclose">قفل الوردية</button></div>
      <p class="sm mut">عند القفل هتعد الفلوس وتكتبها قبل ما السيستم يقولك المفروض كام، وده بيضمن عد مظبوط.</p></div>`;
  } else mine = `<div class="card" style="max-width:720px"><h3>مفيش وردية مفتوحة ليك</h3><p class="sm mut">${ME.role === 'cash' ? 'لازم تفتح وردية قبل ما تحصّل أي فاتورة.' : 'المشرف والأدمن مش لازم يفتحوا وردية، إلا لو هيحصّلوا فلوس من درج.'}</p><button class="btn p" id="shopen">افتح وردية</button></div>`;
  let list = '';
  const [a0, a1] = rangeOf(SF.r);
  const shs = (S.shifts || []).filter(x => (boss || x.by === ME.id) && (!x.closed || (x.closeAt >= a0 && x.closeAt < a1)) && (!SF.b || x.branch === SF.b)).sort((a, b) => (b.closeAt || 9e15) - (a.closeAt || 9e15));
  const dcell = v => `<span class="num" style="color:${Math.abs(v) < 0.01 ? 'var(--ok)' : v < 0 ? 'var(--bad)' : 'var(--gold)'}">${v > 0 ? '+' : ''}${money(v)}</span>`;
  list = `<div class="card" style="margin-top:14px"><div class="row w"><h3 class="grow">${boss ? 'كل الورديات' : 'وردياتك'}</h3>
    <select id="sfr" style="width:auto">${[['today', 'النهارده'], ['yday', 'امبارح'], ['week', 'آخر 7 أيام'], ['month', 'آخر 30 يوم']].map(([k, n]) => `<option value="${k}" ${SF.r === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
    ${boss ? `<select id="sfb" style="width:auto"><option value="">كل الفروع</option>${S.branches.map(b => `<option value="${b.id}" ${SF.b === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select>` : ''}</div>
    <table><tr><th>الكاشير</th><th>الفرع</th><th>من</th><th>لحد</th><th>فواتير</th><th>المبيعات</th>${PKEYS.map(k => `<th>فرق ${PAYS[k]}</th>`).join('')}<th></th></tr>
    ${shs.map(x => { const r = x.closed ? null : shiftCalc(x); return `<tr><td>${esc(user(x.by).n || x.n || '')}</td><td>${esc(br(x.branch).n || '—')}</td><td class="sm num">${fmtD(x.openAt)} ${fmtT(x.openAt)}</td><td class="sm num">${x.closed ? fmtT(x.closeAt) : '<span style="color:var(--gold)">مفتوحة</span>'}</td><td class="num">${x.closed ? x.nOrders : r.n}</td><td class="num">${money(x.closed ? x.total : r.total)}</td>${PKEYS.map(k => `<td>${x.closed ? dcell(x.diff[k] || 0) : '—'}</td>`).join('')}<td><button class="btn sm" data-shp="${x.id}">طباعة</button></td></tr>`; }).join('') || `<tr><td colspan="${7 + PKEYS.length}" class="mut">مفيش ورديات في الفترة دي.</td></tr>`}</table></div>`;
  m.innerHTML = `<h2>${ME.role === 'cash' ? 'الوردية' : 'الورديات'}</h2>${mine}${list}`;
  if ($('#shopen', m)) $('#shopen', m).onclick = () => openShiftDialog();
  if ($('#shclose', m)) $('#shclose', m).onclick = () => closeShiftDialog(sh);
  if ($('#mvout', m)) $('#mvout', m).onclick = () => drawerMove(sh, 'out');
  if ($('#mvin', m)) $('#mvin', m).onclick = () => drawerMove(sh, 'in');
  $('#sfr', m).onchange = e => { SF.r = e.target.value; render(); };
  if ($('#sfb', m)) $('#sfb', m).onchange = e => { SF.b = e.target.value; render(); };
  m.querySelectorAll('[data-shp]').forEach(b => b.onclick = () => printHTML([shiftReportHTML(S.shifts.find(x => x.id === b.dataset.shp))]));
}

/* ---------- admin ---------- */
/* website special band (was the Christmas event): kept in settings.web, read by the site through sz_web_menu */
const WEB_DEF = { on: true, kick: 'حدث خاص في فرع شيراتون', title: 'أجواء كريسماس أوروبا في شرمب زون', c1: 'الخميس، الساعة 8', c2: 'فرع شيراتون، مول سكاي لاين',
  text: 'أجواء كريسماس أوروبا هتكون موجودة في شرمب زون، في فرع شيراتون يوم الخميس الساعة 8. لأي استفسار كلّمنا على الخط الساخن.',
  b1t: 'اتصل 15911', b1u: 'tel:15911', b2t: 'الاتجاهات', b2u: 'https://www.google.com/maps/search/?api=1&query=Shrimp%20Zone%20Sky%20Line%20Mall%20Sheraton%20Cairo', bar: 'أجواء كريسماس في فرع شيراتون، الخميس الساعة 8' };
const okLink = u => !u || /^(tel:\+?[\d-]{3,20}|https:\/\/[^\s"'<>]{4,300}|#[a-z]{2,20})$/.test(u);
let WEB_DRAFT = null;
function vSiteAdmin(ab) {
  const cur = Object.assign({}, WEB_DEF, S.settings.web || {});
  const w = WEB_DRAFT || (WEB_DRAFT = cur);
  const f = (k, label, ph, ta) => `<label>${label}</label>${ta ? `<textarea data-w="${k}" rows="3" maxlength="400" placeholder="${esc(ph || '')}">${esc(w[k] || '')}</textarea>` : `<input data-w="${k}" maxlength="${k.endsWith('u') ? 300 : 120}" value="${esc(w[k] || '')}" placeholder="${esc(ph || '')}">`}`;
  const src = w.ph ? (ONLINE ? `${SB.url}/rest/v1/rpc/sz_photo?id=site-ev&v=${encodeURIComponent(w.ph)}&apikey=${encodeURIComponent(SB.key)}` : (w.pimg || '')) : '';
  ab.innerHTML = `<div class="card" style="max-width:760px"><h3>الفقرة الخاصة على موقع المطعم</h3>
    <p class="sm mut">دي الفقرة اللي فيها عرض أو حدث (زي الكريسماس) والشريط اللي فوق الموقع. غيّر الكلام والصورة، أو اقفلها خالص، ودوس حفظ. بتظهر على الموقع بعد ريفريش.</p>
    <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" id="won" style="width:auto" ${w.on !== false ? 'checked' : ''}> تظهر على الموقع</label>
    ${f('bar', 'كلام الشريط اللي فوق', 'مثلاً: خصم 20% على الصواني لحد آخر الشهر')}
    ${f('kick', 'سطر صغير فوق العنوان', 'مثلاً: عرض لفترة محدودة')}
    ${f('title', 'العنوان', 'مثلاً: صينية العيلة بسعر خاص')}
    <div class="row w">${'<div class="grow">' + f('c1', 'معلومة 1 (الميعاد)', 'مثلاً: من 1 لـ 15 يناير') + '</div><div class="grow">' + f('c2', 'معلومة 2 (المكان)', 'مثلاً: كل الفروع') + '</div>'}</div>
    ${f('text', 'الكلام', 'اكتب تفاصيل العرض أو الحدث', true)}
    <div class="row w"><div class="grow">${f('b1t', 'الزرار الأساسي: الكلام', 'مثلاً: اتصل 15911')}</div><div class="grow">${f('b1u', 'الزرار الأساسي: الرابط', 'tel:15911 أو https://... أو #menu')}</div></div>
    <div class="row w"><div class="grow">${f('b2t', 'الزرار التاني: الكلام (فاضي = من غير زرار)', 'مثلاً: شوف المنيو')}</div><div class="grow">${f('b2u', 'الزرار التاني: الرابط', '#menu')}</div></div>
    <label>الصورة</label><div class="phc">${src ? `<img src="${esc(src)}" alt="" style="width:120px;height:120px;object-fit:cover;border-radius:10px">` : '<span class="sm mut">الصورة الأصلية بتاعة الموقع</span>'}<label class="btn sm phb">📷 ${src ? 'غيّر' : 'صورة جديدة'}<input type="file" accept="image/*" id="wimg" hidden></label>${w.ph ? '<button class="btn sm" id="wunph">رجّع الصورة الأصلية</button>' : ''}</div>
    <p class="sm mut">الروابط: <b>tel:15911</b> للاتصال، <b>#menu</b> للمنيو، <b>#trays</b> للصواني، <b>#branches</b> للفروع، أو أي رابط يبدأ بـ https://</p>
    <div class="row" style="margin-top:12px"><button class="btn g" id="wsv">حفظ</button><button class="btn" id="wdef">رجّع الكريسماس زي ما كان</button></div></div>`;
  const collect = () => { ab.querySelectorAll('[data-w]').forEach(i => { w[i.dataset.w] = i.value.trim(); }); w.on = $('#won').checked; };
  $('#wimg').onchange = async e => {
    const file = e.target.files && e.target.files[0]; if (!file) return; collect();
    try { const url = await shrinkPhoto(file), mime = url.slice(5, url.indexOf(';'));
      if (ONLINE) w.ph = await rpc('sz_photo_put', { p_token: TOKEN, p_id: 'site-ev', p_data: url.slice(url.indexOf(',') + 1), p_mime: mime }); else { w.pimg = url; w.ph = uid(); }
      toast('الصورة اترفعت. دوس "حفظ" عشان تظهر على الموقع.');
    } catch (er) { toast(er.code === 'too_big' ? 'الصورة كبيرة أوي.' : er.message === 'not_image' ? 'الملف ده مش صورة.' : 'الصورة مترفعتش. جرب تاني.'); }
    render();
  };
  if ($('#wunph')) $('#wunph').onclick = () => { collect(); delete w.ph; delete w.pimg; render(); };
  $('#wdef').onclick = () => { WEB_DRAFT = Object.assign({}, WEB_DEF); render(); toast('رجع كلام الكريسماس. دوس "حفظ" عشان يتطبق.'); };
  $('#wsv').onclick = () => {
    collect();
    if (w.on && !w.title) return toast('اكتب العنوان الأول.');
    const bad = ['b1u', 'b2u'].find(k => !okLink(w[k])); if (bad) return toast('الرابط ده مش مظبوط. اكتبه زي tel:15911 أو #menu أو https://...');
    const out = Object.assign({}, w); delete out.pimg; if (!ONLINE && w.pimg) out.pimg = w.pimg;
    S.settings.web = out; WEB_DRAFT = null;
    audit('تعديل فقرة الموقع', null, (w.on ? 'ظاهرة: ' : 'مقفولة: ') + (w.title || '')); save(); toast('اتحفظت. اعمل ريفريش للموقع وهتلاقيها.'); render();
  };
}
let ATAB = 'menu';
function vAdmin(m) {
  m.innerHTML = `<div class="tabs" style="margin-bottom:12px">${[['menu', 'المنيو'], ['site', 'الموقع (الفقرة الخاصة)'], ['users', 'المستخدمين والدخول'], ['areas', 'المناطق والفروع'], ['drivers', 'الطيارين'], ['settings', 'الضرايب والخدمة']].filter(([k]) => k !== 'users' || ME.role === 'admin').map(([k, n]) => `<button class="btn ${ATAB === k ? 'on' : ''}" data-a="${k}">${n}</button>`).join('')}</div><div id="ab"></div>`;
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { ATAB = b.dataset.a; render(); });
  const ab = $('#ab');
  if (ATAB === 'users' && ME.role !== 'admin') ATAB = 'settings';
  if (ATAB === 'users') {
    const noLoc = S.branches.filter(b => typeof b.lat !== 'number');
    ab.innerHTML = `<div class="card"><div class="row"><h3 class="grow">المستخدمين</h3><button class="btn p sm" id="nu">+ مستخدم جديد</button></div>
      <p class="sm mut">اعمل يوزر لكل كاشير وموظف كول سنتر، وكل واحد بيدخل باليوزر والباسورد بتوعه. لو حد كتب الباسورد غلط 10 مرات اليوزر بتاعه بس بيقفل 10 دقايق. "إيقاف" بيقفل اليوزر فورًا ويخرّجه من أي جهاز فاتح عليه، و"تشغيل" بيرجّعه.</p>
      <table><tr><th>الاسم</th><th>الدور</th><th>الفرع</th><th>اليوزر</th><th>الحالة</th><th></th></tr>
      ${S.users.map(u => `<tr><td>${esc(u.n)}</td><td>${ROLES[u.role]}</td><td>${u.branch ? esc(br(u.branch).n) : '—'}</td><td><bdi dir="ltr">${esc(u.login || '')}</bdi></td><td>${u.off ? '<span style="color:var(--bad)">موقوف</span>' : '<span style="color:var(--ok)">شغال</span>'}</td><td style="white-space:nowrap"><button class="btn sm" data-e="${u.id}">تعديل</button> ${u.id === ME.id ? '' : `<button class="btn sm ${u.off ? 'g' : 'bad'}" data-t="${u.id}">${u.off ? 'تشغيل' : 'إيقاف'}</button>`}</td></tr>`).join('')}</table></div>
      <div class="card" style="margin-top:14px;max-width:760px"><h3>دخول الفروع من مكان الفرع بس</h3>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="geo" style="width:auto" ${S.settings.geoLock ? 'checked' : ''}> يوزر الكاشير يدخل بس وهو في الفرع بتاعه</label>
        <p class="sm mut">لما ده يكون شغال، البرنامج بيطلب مكان الجهاز وقت الدخول، ولو الجهاز برا الفرع الدخول بيترفض. ودخول الكاشير بيخلص بعد 16 ساعة (وردية) فلازم يدخل تاني من الفرع. الكول سنتر والمشرف والأدمن مش متأثرين.<br>حدد مكان كل فرع الأول من تبويب "المناطق والفروع".</p>
        ${noLoc.length ? `<p class="sm" style="color:var(--warn)">فروع لسه مكانها متحددش: ${noLoc.map(b => esc(b.n)).join('، ')}. الكاشير بتاعها مش هيعرف يدخل وده شغال.</p>` : '<p class="sm" style="color:var(--ok)">كل الفروع مكانها متحدد.</p>'}
      </div>`;
    $('#geo').onchange = e => { const v = e.target.checked; const go = () => { S.settings.geoLock = v; audit(v ? 'تشغيل قفل الدخول على مكان الفرع' : 'إيقاف قفل الدخول على مكان الفرع', null, ''); save(); toast(v ? 'الكاشير هيدخل من الفرع بس.' : 'اتلغى قفل المكان.'); render(); };
      if (v && noLoc.length) { e.target.checked = false; sure(`فيه ${noLoc.length} فرع مكانهم متحددش، والكاشير بتاعهم مش هيعرف يدخل. تشغله برضو؟`, go); } else go(); };
    ab.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const u = S.users.find(x => x.id === b.dataset.t); const go = () => { u.off = !u.off; audit(u.off ? 'إيقاف مستخدم' : 'تشغيل مستخدم', null, u.n); save(); toast(u.off ? `اتقفل ${u.n}.` : `اتفتح ${u.n}.`); render(); }; u.off ? go() : sure(`تقفل ${u.n}؟ هيخرج من أي جهاز فاتح عليه.`, go); });
    const edit = u => {
      const isNew = !u; u = u || { id: uid(), n: '', role: 'cash', pin: '', branch: S.branches[0].id };
      modal(`<h2>${isNew ? 'مستخدم جديد' : 'تعديل ' + esc(u.n)} <button class="btn sm" data-x>✕</button></h2>
        <label>الاسم</label><input id="un" value="${esc(u.n)}">
        <label>الدور</label><select id="ur">${Object.entries(ROLES).map(([k, n]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div id="ubw"><label>الفرع</label><select id="ub">${S.branches.map(b => `<option value="${b.id}" ${u.branch === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select></div>
        <label>اليوزر (إنجليزي)</label><input id="ul" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(u.login || '')}">
        <label>الباسورد (6 حروف أو أرقام على الأقل)${ONLINE && !isNew ? ' <span class="mut">سيبه فاضي لو مش هتغيره</span>' : ''}</label><input id="up" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" value="${ONLINE ? '' : esc(u.pin)}">
        <label><input type="checkbox" id="uo" style="width:auto" ${u.off ? 'checked' : ''}> إيقاف المستخدم</label>
        <div class="row" style="margin-top:12px"><button class="btn p grow" id="us">حفظ</button></div>`, mk => {
        const bw = () => $('#ubw', mk).classList.toggle('hide', !BR_ROLES.includes($('#ur', mk).value)); bw(); $('#ur', mk).onchange = bw;
        $('#us', mk).onclick = () => {
          const n = $('#un', mk).value.trim(), pin = toLatin($('#up', mk).value).trim(), lg = cleanLogin($('#ul', mk).value), role = $('#ur', mk).value;
          if (n.length < 2) return toast('اكتب الاسم.'); if (!okLogin(lg)) return toast(LOGIN_HINT); if (S.users.some(x => x.login === lg && x.id !== u.id)) return toast('اليوزر ده مستخدم لموظف تاني. اختار غيره.');
          if ((isNew || pin !== (u.pin || '')) && (pin || isNew || !ONLINE) && !okPass(pin)) return toast(PASS_HINT);
          if (!ONLINE && S.users.some(x => x.pin === pin && x.id !== u.id)) return toast('الباسورد ده مستخدم لموظف تاني. اختار غيره.');
          if (u.id === ME.id && (role !== 'admin' || $('#uo', mk).checked)) return toast('مينفعش تشيل صلاحية الأدمن من نفسك.');
          if (ONLINE && !pin) delete u.pin;
          Object.assign(u, { n, login: lg, ...(pin ? { pin } : {}), role, branch: BR_ROLES.includes(role) ? $('#ub', mk).value : null, off: $('#uo', mk).checked });
          if (isNew) S.users.push(u); audit(isNew ? 'إضافة مستخدم' : 'تعديل مستخدم', null, n + ' · ' + ROLES[role]); save(); close(); render();
        };
      });
    };
    $('#nu').onclick = () => edit(null); ab.querySelectorAll('[data-e]').forEach(b => b.onclick = () => edit(S.users.find(u => u.id === b.dataset.e)));
  }
  if (ATAB === 'areas') {
    ab.innerHTML = `<div class="card"><div class="row"><h3 class="grow">المناطق: كل منطقة تتبع أقرب فرع ومصاريف التوصيل بتاعتها</h3><button class="btn p sm" id="na">+ منطقة</button></div>
      <table><tr><th>المنطقة</th><th>الفرع المسؤول</th><th>التوصيل</th><th></th></tr>${S.areas.map(a => `<tr><td><input data-an="${a.id}" value="${esc(a.n)}"></td><td><select data-ab="${a.id}">${S.branches.map(b => `<option value="${b.id}" ${a.branch === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select></td><td style="width:110px"><input type="text" inputmode="decimal" data-af="${a.id}" value="${a.fee}"></td><td><button class="btn sm bad" data-ad="${a.id}">حذف</button></td></tr>`).join('')}</table>
      <div class="row" style="margin-top:10px"><button class="btn g" id="sa">حفظ المناطق</button></div></div>
      <div class="card" style="margin-top:14px"><h3>الفروع</h3><p class="sm mut">مكان الفرع: الصق لينك جوجل ماب للفرع أو الإحداثيات (مثلاً 30.0921, 31.3264)، أو افتح البرنامج على جهاز الفرع نفسه ودوس "📍 من الجهاز ده". النطاق هو المسافة المسموحة حوالين الفرع بالمتر.</p>
      <table><tr><th>الفرع</th><th>صورة الفرع (للموقع)</th><th>العنوان</th><th>المكان</th><th>النطاق (متر)</th><th></th></tr>${S.branches.map(b => `<tr><td style="width:130px"><input data-bn="${b.id}" value="${esc(b.n)}"></td><td style="white-space:nowrap"><div class="phc" style="margin:0">${b.ph ? `<img class="mth" src="${esc(brPhotoUrl(b))}" alt="">` : ''}<label class="btn sm phb">📷 ${b.ph ? 'غيّر' : 'صورة'}<input type="file" accept="image/*" data-bup="${b.id}" hidden></label>${b.ph ? `<button class="btn sm" data-bunph="${b.id}">شيل</button>` : ''}</div></td><td><input data-ba="${b.id}" value="${esc(b.addr)}"></td><td style="min-width:210px"><input data-bl="${b.id}" placeholder="لينك جوجل ماب أو إحداثيات" value="${typeof b.lat === 'number' ? b.lat + ', ' + b.lng : ''}"></td><td style="width:90px"><input type="text" inputmode="decimal" data-br="${b.id}" value="${b.r || 150}" min="30" max="2000"></td><td style="white-space:nowrap"><button class="btn sm" data-here="${b.id}">📍 من الجهاز ده</button>${typeof b.lat === 'number' ? ` <a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${b.lat},${b.lng}">شوفه</a>` : ''}</td></tr>`).join('')}</table>
      <div class="row" style="margin-top:10px"><button class="btn g" id="sb">حفظ الفروع</button><button class="btn" id="nb">+ فرع جديد</button></div></div>`;
    $('#na').onclick = () => { S.areas.push({ id: uid(), n: 'منطقة جديدة', branch: S.branches[0].id, fee: 25 }); save(); render(); };
    ab.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => sure('تحذف المنطقة دي؟', () => { S.areas = S.areas.filter(a => a.id !== b.dataset.ad); save(); render(); }));
    $('#sa').onclick = () => { S.areas.forEach(a => { a.n = ab.querySelector(`[data-an="${a.id}"]`).value.trim() || a.n; a.branch = ab.querySelector(`[data-ab="${a.id}"]`).value; a.fee = +ab.querySelector(`[data-af="${a.id}"]`).value || 0; }); audit('تعديل المناطق', null, ''); save(); toast('اتحفظت المناطق.'); };
    ab.querySelectorAll('[data-here]').forEach(x => x.onclick = async () => { x.disabled = true; x.textContent = 'بيحدد...'; try { const c = await getPos(); ab.querySelector(`[data-bl="${x.dataset.here}"]`).value = c.latitude.toFixed(6) + ', ' + c.longitude.toFixed(6); toast(`اتحدد المكان (الدقة حوالي ${fmtDist(c.accuracy)}). دوس حفظ الفروع.`); } catch (g) { toast(g.code === 1 ? 'لازم تسمح للبرنامج يعرف الموقع.' : 'مقدرناش نحدد مكان الجهاز.'); } x.disabled = false; x.textContent = '📍 من الجهاز ده'; });
    $('#sb').onclick = () => { let bad = null; S.branches.forEach(b => { b.n = ab.querySelector(`[data-bn="${b.id}"]`).value.trim() || b.n; b.addr = ab.querySelector(`[data-ba="${b.id}"]`).value.trim(); const lt = ab.querySelector(`[data-bl="${b.id}"]`).value.trim(); if (lt) { const ll = parseLatLng(lt); if (ll) { b.lat = ll.lat; b.lng = ll.lng; } else bad = b.n; } else { delete b.lat; delete b.lng; } b.r = Math.min(2000, Math.max(30, +ab.querySelector(`[data-br="${b.id}"]`).value || 150)); }); if (bad) return toast(`مكان فرع ${bad} مش مفهوم. الصق لينك جوجل ماب فيه الإحداثيات أو اكتبهم كده: 30.0921, 31.3264`); audit('تعديل الفروع', null, ''); save(); toast('اتحفظت الفروع.'); render(); };
    ab.querySelectorAll('[data-bup]').forEach(inp => inp.onchange = async () => {
      const f = inp.files && inp.files[0], b = S.branches.find(x => x.id === inp.dataset.bup); if (!f || !b) return;
      inp.closest('label').firstChild.textContent = '⏳ بيرفع... ';
      try { const url = await shrinkPhoto(f), mime = url.slice(5, url.indexOf(';'));
        if (ONLINE) b.ph = await rpc('sz_photo_put', { p_token: TOKEN, p_id: 'br-' + b.id, p_data: url.slice(url.indexOf(',') + 1), p_mime: mime }); else { b.pimg = url; b.ph = uid(); }
        audit('صورة فرع', null, b.n); save(); toast('صورة فرع ' + b.n + ' اترفعت. هتظهر على الموقع بعد ريفريش.');
      } catch (e) { toast(e.code === 'too_big' ? 'الصورة كبيرة أوي.' : e.message === 'not_image' ? 'الملف ده مش صورة.' : 'الصورة مترفعتش. جرب تاني.'); }
      render();
    });
    ab.querySelectorAll('[data-bunph]').forEach(x => x.onclick = () => { const b = S.branches.find(y => y.id === x.dataset.bunph); if (!b) return; delete b.ph; delete b.pimg; save(); render(); });
    $('#nb').onclick = () => ask('اسم الفرع الجديد', '', n => { if (n) { S.branches.push({ id: uid(), n, addr: '' }); save(); render(); } });
  }
  if (ATAB === 'menu') vMenuAdmin(ab);
  if (ATAB === 'site') vSiteAdmin(ab);
  if (ATAB === 'drivers') {
    ab.innerHTML = `<div class="card"><div class="row"><h3 class="grow">الطيارين لكل فرع</h3><button class="btn p sm" id="ndv">+ طيار</button></div>
      <table><tr><th>الاسم</th><th>الموبايل</th><th>الفرع</th><th>شغال</th><th></th></tr>${S.drivers.map(d => `<tr data-dv="${d.id}"><td><input data-k="n" value="${esc(d.n)}"></td><td><input data-k="phone" inputmode="tel" value="${esc(d.phone || '')}"></td><td><select data-k="branch">${S.branches.map(b => `<option value="${b.id}" ${d.branch === b.id ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select></td><td><input type="checkbox" data-k="on" style="width:auto" ${d.off ? '' : 'checked'}></td><td><button class="btn sm bad" data-rm="${d.id}">حذف</button></td></tr>`).join('')}</table>
      <div class="row" style="margin-top:10px"><button class="btn g" id="sdv">حفظ الطيارين</button></div></div>`;
    $('#ndv').onclick = () => { S.drivers.push({ id: uid(), n: 'طيار جديد', phone: '', branch: S.branches[0].id }); save(); render(); };
    ab.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => sure('تحذف الطيار ده؟', () => { S.drivers = S.drivers.filter(d => d.id !== b.dataset.rm); save(); render(); }));
    $('#sdv').onclick = () => { ab.querySelectorAll('[data-dv]').forEach(r => { const d = drv(r.dataset.dv); d.n = $('[data-k="n"]', r).value.trim() || d.n; d.phone = normPhone($('[data-k="phone"]', r).value); d.branch = $('[data-k="branch"]', r).value; d.off = !$('[data-k="on"]', r).checked; }); audit('تعديل الطيارين', null, ''); save(); toast('اتحفظ الطيارين.'); render(); };
  }
  if (ATAB === 'settings') {
    const st = S.settings;
    const chk = (k, t) => `<label style="display:inline-flex;gap:6px;align-items:center;margin-inline-end:14px"><input type="checkbox" style="width:auto" data-on="${k}:${t}" ${st[k][t] ? 'checked' : ''}>${TYPES[t]}</label>`;
    const on = k => `<div>${Object.keys(TYPES).map(t => chk(k, t)).join('')}</div>`;
    ab.innerHTML = `<div class="card" style="max-width:620px"><h3>الضرايب والخدمة</h3>
      <label>القيمة المضافة %</label><input id="sv" type="text" inputmode="decimal" step="0.1" value="${st.vat}">
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="si" style="width:auto" ${st.vatIncluded ? 'checked' : ''}> أسعار المنيو شاملة القيمة المضافة</label>
      <label>الخدمة (سيرفيس) % <span class="mut">(0 = مفيش)</span></label><input id="ss" type="text" inputmode="decimal" step="0.1" value="${st.service}"><label>تتحسب على:</label>${on('serviceOn')}
      <label>ضريبة السياحة % <span class="mut">(0 = مفيش)</span></label><input id="su" type="text" inputmode="decimal" step="0.1" value="${st.tourism}"><label>تتحسب على:</label>${on('tourismOn')}
      <p class="sm mut">الحسبة: الخدمة وضريبة السياحة على قيمة الأكل بعد الخصم، والقيمة المضافة على الأكل + الخدمة. مصاريف التوصيل لكل منطقة من تبويب "المناطق والفروع".</p>
      <h3 style="margin-top:14px">الهولد</h3>
      <label>نسبة المقدم لأول أوردر دليفري %</label><input id="sd" type="text" inputmode="decimal" value="${st.depositPct}">
      <div class="row" style="margin-top:12px"><button class="btn g" id="ssv">حفظ</button></div></div>
      ${ME.role === 'admin' && !ONLINE ? `<div class="card" style="max-width:620px;margin-top:14px"><h3>بيانات التجربة</h3><p class="sm mut">ترجّع السيستم زي ما كان أول مرة (بيمسح كل الأوردرات والتعديلات من الجهاز ده).</p><button class="btn bad" id="rst">مسح بيانات التجربة</button></div>` : ''}`;
    $('#ssv').onclick = () => {
      st.vat = +$('#sv').value || 0; st.vatIncluded = $('#si').checked; st.service = +$('#ss').value || 0; st.tourism = +$('#su').value || 0; st.depositPct = Math.min(100, +$('#sd').value || 0);
      ab.querySelectorAll('[data-on]').forEach(c => { const [k, t] = c.dataset.on.split(':'); st[k][t] = c.checked; });
      audit('تعديل الإعدادات', null, `قيمة مضافة ${st.vat}% ${st.vatIncluded ? '(شاملة)' : ''} · خدمة ${st.service}% · سياحة ${st.tourism}% · مقدم ${st.depositPct}%`); save(); toast('اتحفظت الإعدادات.'); render();
    };
    if ($('#rst')) $('#rst').onclick = () => sure('متأكد؟ كل بيانات التجربة هتتمسح.', () => { localStorage.removeItem(KEY); S = load(); ME = S.users.find(u => u.role === 'admin'); sessionStorage.setItem('sz-me', ME.id); save(); render(); });
  }
}

setInterval(() => { if (ME && ['branch', 'live', 'holds', 'web', 'track'].includes(VIEW) && !document.querySelector('.mask') && !isTyping()) render(); }, 30000);
if (ONLINE) onlineBoot(); else render();
