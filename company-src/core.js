'use strict';
/* Shrimp Zone company system: data, sync, attendance and payroll arithmetic, small UI kit. Screens are in views.js. */
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const money = n => r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const egp = n => (Math.round(+n || 0) + 0).toLocaleString('en-US');
const qtyF = n => (Math.round((+n || 0) * 1000) / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 });
const toLatin = t => String(t ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/٫/g, '.').replace(/[٬,]/g, '');
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

const ROLES = { owner: 'الإدارة', hr: 'الموارد البشرية', acc: 'الحسابات', bm: 'مدير فرع', store: 'المخزن', chef: 'شيف', emp: 'موظف' };
const ROLE_HELP = { owner: 'يشوف ويعدّل كل حاجة في كل الفروع', hr: 'ملفات الموظفين والحضور والإجازات والمرتبات', acc: 'الخزنة والموردين والمبيعات والمرتبات', bm: 'حضور وشيفتات ومخزن ومصاريف فرعه', store: 'الأرصدة والاستلام والتوزيع. من غير فرع = المخزن الرئيسي', chef: 'طلبات المطبخ والهالك. من غير فرع = الشيف العام ويكتب الوصفات', emp: 'بصمته وشيفتاته وإجازاته ومرتبه ومهامه' };
const JOBS = [['ويتر', 'emp'], ['كابتن صالة', 'emp'], ['ستيوارد', 'emp'], ['عامل نظافة', 'emp'], ['كاشير', 'emp'], ['كول سنتر', 'emp'], ['طيار دليفري', 'emp'], ['شيف', 'chef'], ['شيف عام', 'chef'], ['مساعد شيف', 'emp'], ['أمين مخزن', 'store'], ['محاسب', 'acc'], ['مسؤول موارد بشرية', 'hr'], ['مدير فرع', 'bm'], ['المدير العام', 'owner']];
const LEAVES = { annual: 'سنوية', casual: 'عارضة', sick: 'مرضية', unpaid: 'من غير مرتب', late: 'إذن تأخير', early: 'إذن خروج بدري' };
const ACCS = { safe: 'الخزنة', bank: 'البنك', wallet: 'المحفظة وإنستاباي' };
const OUT_CATS = ['إيجار', 'كهرباء ومياه وغاز', 'صيانة', 'نقل وبنزين', 'تسويق', 'أدوات ونظافة', 'ضرايب ورسوم', 'ضيافة', 'مصاريف تانية'];
const IN_CATS = ['توريد مبيعات', 'إيداع من الإدارة', 'إيراد تاني'];
const NOT_EXPENSE = ['موردين', 'مرتبات', 'سلف', 'تحويل بين الحسابات', 'مسحوبات الإدارة'];
const MOVES = { in: 'استلام من مورد', ship: 'خرج لفرع', recv: 'وصل الفرع', waste: 'هالك', use: 'استخدام داخلي', count: 'فرق جرد', sale: 'مبيعات' };
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ST = { pending: ['مستني', 'w'], ok: ['موافق عليه', 'g'], no: ['مرفوض', 'b'], cancel: ['ملغي', 'm'], open: ['مفتوح', 'w'], done: ['تم', 'g'], new: ['جديد', 'w'], sent: ['في الطريق', 'c'], paid: ['اتصرف', 'g'], closed: ['مقفول', 'c'], void: ['ملغي', 'b'] };
const pill = (st, txt) => `<span class="pill ${(ST[st] || ['', 'm'])[1]}">${txt || (ST[st] || [st])[0]}</span>`;

const ERR = { bad_points: 'راجع الأرقام: قيمة النقطة لازم تكون أقل من نص اللي العميل دفعه عشانها، وأقل عدد نقاط 1.', bad_pin: 'اليوزر أو الباسورد غلط، أو اليوزر موقوف.', too_many: 'اليوزر ده اتقفل 10 دقايق عشان الباسورد اتكتب غلط كتير. باقي الموظفين يقدروا يدخلوا عادي.', bad_login: 'اليوزر من 3 حروف أو أكتر، إنجليزي وأرقام من غير مسافات.', login_taken: 'اليوزر ده مستخدم لموظف تاني. اختار غيره.', forbidden: 'معندكش صلاحية للخطوة دي.', self_lock: 'مينفعش تغيّر صلاحيتك أو توقف نفسك.', bad_name: 'اكتب الاسم.', bad_new: 'الباسورد 6 حروف أو أرقام على الأقل، إنجليزي ومن غير مسافات.', need_branch: 'اختار الفرع.', code_taken: 'الكود ده مستخدم لموظف تاني.', bad_data: 'فيه خانة ناقصة أو رقم مش مظبوط.', overlap: 'عندك إجازة تانية في نفس الأيام.', own_request: 'مينفعش توافق على طلبك إنت.', already: 'الطلب ده اتعمل قبل كده.', month_open: 'الشهر لسه مخلصش. المرتبات تتقفل من أول يوم في الشهر اللي بعده.', month_closed: 'مرتبات الشهر ده مقفولة.', has_payments: 'فيه فلوس اتصرفت عليه، الغي الصرف الأول.', has_stock: 'الصنف ده لسه ليه رصيد في المخزن.', no_stock: 'الرصيد مش مكفي', too_much: 'الرقم أكبر من المتاح.', bad_sup: 'اختار المورد.', bad_item: 'فيه صنف مش موجود.', already_in: 'إنت مسجل حضور بالفعل.', not_in: 'مفيش حضور مسجل عشان تعمل انصراف.', need_location: 'لازم تسمح للموقع عشان تسجل من الفرع.' };

/* ---------- server ---------- */
const CFG = window.SC_CONFIG || {}, DEMO = window.SC_DEMO || null;
let TOKEN = null, REV = 0, ME = null, TODAY = '', SKEW = 0, NET = true, pollT = null;
let D = fresh();
function fresh() { return { emps: new Map(), recs: {}, stock: new Map(), branches: [], menu: [] }; }
async function rpc(fn, args) {
  if (DEMO) return DEMO.rpc(fn, args);
  let r;
  try { r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }); }
  catch (e) { const x = new Error('net'); x.code = 'net'; throw x; }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) { const x = new Error((j && j.message) || 'HTTP ' + r.status); x.code = x.message; x.detail = j && j.details; throw x; }
  return j;
}
const call = (fn, a) => rpc(fn, { p_token: TOKEN, ...a });
function errText(e) {
  if (e.code === 'net') return 'مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.';
  if (e.code === 'no_stock') return 'الرصيد مش مكفي من ' + iName(e.detail) + '.';
  return ERR[e.code] || 'الخطوة متنفذتش. جرّب تاني. (' + (e.code || e.message) + ')';
}
let pulling = null;
async function pull(first) {
  if (pulling) { await pulling.catch(() => {}); if (!first) return pull1(false); }
  pulling = pull1(first); try { return await pulling; } finally { pulling = null; }
}
async function pull1(first) {
  const r = await rpc('sc_pull', { p_token: TOKEN, p_since: first ? 0 : Math.max(0, REV - 20) });
  let ch = first;
  if (first) D = fresh();
  const sig = JSON.stringify(r.branches); if (D.bsig !== sig) { D.branches = r.branches; D.bsig = sig; ch = true; }
  if (r.menu) { D.menu = r.menu; D.vat = r.vat; }
  const put = (m, k, v) => { const j = JSON.stringify(v), o = m.get(k); if (!o || o._j !== j) { Object.defineProperty(v, '_j', { value: j, enumerable: false }); m.set(k, v); ch = true; } };
  r.emps.forEach(e => put(D.emps, e.id, e));
  r.recs.forEach(x => { const m = D.recs[x.k] = D.recs[x.k] || new Map(); if (x.del) { if (m.delete(x.id)) ch = true; } else put(m, x.id, x); });
  r.stock.forEach(s => put(D.stock, s.l + '|' + s.i, s));
  if (TODAY !== r.today) { TODAY = r.today; ch = true; }
  SKEW = r.now - Date.now(); REV = Math.max(REV, +r.rev || 0); ME = D.emps.get(r.me); ACACHE.clear(); setNet(true);
  return ch;
}
function setNet(v) { NET = v; const n = $('#net'); if (n) n.hidden = v; }
const now = () => Date.now() + SKEW;
function poll() {
  clearInterval(pollT);
  pollT = setInterval(async () => {
    if (!TOKEN || document.hidden) return;
    try { if (await pull(false) || true) if (!$('.mask') && !typing()) render(true); } catch (e) { if (e.code === 'no_session') return ended(); setNet(false); }
  }, DEMO ? 60000 : 15000);
}
const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
function ended() { stop(); toast('اتعمل خروج. ادخل تاني باليوزر والباسورد.'); }
function stop() { TOKEN = null; ls.del('sc-token'); clearInterval(pollT); ME = null; D = fresh(); QC.clear(); REV = 0; closeModal(); render(); }

/* ---------- lookups ---------- */
const R = k => D.recs[k] ? [...D.recs[k].values()] : [];
const rec = (k, id) => D.recs[k] && D.recs[k].get(id);
const E = id => D.emps.get(id);
const eName = id => (E(id) || {}).n || (id === 'auto' ? 'السيستم' : 'غير معروف');
const bName = id => !id || id === 'main' ? 'المخزن الرئيسي' : (D.branches.find(b => b.id === id) || { n: id }).n;
const place = e => e.branch ? bName(e.branch) : 'الإدارة';
const iName = id => (rec('item', id) || { d: { n: 'صنف محذوف' } }).d.n;
const is = (...r) => ME && r.includes(ME.role);
const boss = () => is('owner', 'hr');
const RULES = () => ({ grace: 15, q: 60, h: 120, absent: 1, ot: 0, annual: 21, casual: 6, ...((rec('conf', 'rules') || {}).d || {}) });
const staff = () => [...D.emps.values()].filter(e => !e.off).sort((a, b) => a.code - b.code);
const team = b => staff().filter(e => e.role !== 'owner' && (is('bm') ? e.branch === ME.branch : !b || (b === 'hq' ? !e.branch : e.branch === b)));

/* ---------- dates: everything is Cairo time, whatever the device says ---------- */
const TZ = 'Africa/Cairo';
const pad = n => String(n).padStart(2, '0');
const addD = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
const dayN = d => DAYS[dow(d)];
const fmtD = d => new Date(d + 'T12:00:00Z').toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmtM = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtT = t => new Date(+t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
const cairoDay = t => new Date(+t).toLocaleDateString('en-CA', { timeZone: TZ });
const fmtDT = t => fmtD(cairoDay(t)) + '، ' + fmtT(t);
const hm = t => { const [h, m] = t.split(':').map(Number); return new Date(Date.UTC(2020, 0, 1, h, m)).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }); };
function offMs(t) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4; }
function ts(d, t) { const g = Date.parse(d + 'T' + t + ':00Z'); return g - offMs(g - offMs(g)); }
const monthDays = m => { const [y, mo] = m.split('-').map(Number), n = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => m + '-' + pad(i + 1)); };
const addM = (m, n) => { const [y, mo] = m.split('-').map(Number), x = new Date(Date.UTC(y, mo - 1 + n, 1)); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1); };
const thisM = () => TODAY.slice(0, 7);
const mins = n => n >= 60 ? Math.floor(n / 60) + ' س' + (n % 60 ? ' و' + n % 60 + ' د' : '') : n + ' دقيقة';

/* ---------- attendance: worked out from schedule, punches, leaves and holidays each time it is shown ---------- */
const ACACHE = new Map();
function idx() {
  let x = ACACHE.get('_'); if (x) return x;
  x = { p: {}, l: {}, h: {}, s: D.recs.sched || new Map() };
  R('punch').forEach(p => (x.p[p.emp + ':' + p.day] = x.p[p.emp + ':' + p.day] || []).push(p));
  R('leave').forEach(l => { if (l.st === 'ok') (x.l[l.emp] = x.l[l.emp] || []).push(l); });
  R('holi').forEach(h => x.h[h.day] = h.d.n);
  ACACHE.set('_', x); return x;
}
function planOf(e, d) {   // the day's plan: its own schedule entry, else the employee's usual shift and weekly day off
  const s = idx().s.get(e.id + ':' + d), ed = e.d || {};
  if (s) return s.d.off ? { off: true, set: true } : { shift: rec('shift', s.d.shift), set: true };
  if ((ed.offd || []).includes(dow(d))) return { off: true };
  return ed.shift ? { shift: rec('shift', ed.shift) } : {};
}
const inWork = (e, d) => { const x = e.d || {}; return !(x.hire && d < x.hire) && !(x.left && d > x.left); };
function dayOf(e, d) {
  const key = e.id + d, c = ACACHE.get(key); if (c) return c;
  const x = idx(), pl = planOf(e, d), ps = (x.p[e.id + ':' + d] || []).slice().sort((a, b) => a.d.at - b.d.at), sh = pl.shift && pl.shift.d;
  const lv = (x.l[e.id] || []).filter(l => l.day <= d && l.d.to >= d), full = lv.find(l => !['late', 'early'].includes(l.d.t));
  const o = { d, plan: pl, ps, late: 0, early: 0, ot: 0, min: 0, leave: full, holi: x.h[d] };
  if (!inWork(e, d)) o.st = 'x';
  else if (ps.length) {
    const ins = ps.filter(p => p.d.k === 'in'), outs = ps.filter(p => p.d.k === 'out');
    o.in = ins[0] && ins[0].d.at; o.out = outs.length && outs[outs.length - 1].d.at > (ins.length ? ins[ins.length - 1].d.at : 0) ? outs[outs.length - 1].d.at : null;
    let op = null; ps.forEach(p => { if (p.d.k === 'in') op = p.d.at; else if (op) { o.min += Math.round((p.d.at - op) / 6e4); op = null; } });
    o.open = !o.out && now() - (ins.length ? ins[ins.length - 1].d.at : 0) < 18 * 36e5; o.st = 'ok';
    if (sh && !pl.off && !o.holi && !full) {
      const a = ts(d, sh.a), z = ts(sh.z <= sh.a ? addD(d, 1) : d, sh.z), ex = t => lv.filter(l => l.d.t === t).reduce((s, l) => s + (+l.d.min || 0), 0);
      if (o.in) o.late = Math.max(0, Math.floor((o.in - a) / 6e4) - ex('late'));
      if (o.out) { o.early = Math.max(0, Math.floor((z - o.out) / 6e4) - ex('early')); o.ot = Math.max(0, Math.floor((o.out - z) / 6e4)); }
    } else if (o.out) o.ot = o.min;   // worked on a day off or a holiday
  }
  else if (full) o.st = 'leave';
  else if (o.holi) o.st = 'holi';
  else if (pl.off) o.st = 'off';
  else if (!sh) o.st = 'none';
  else if (d > TODAY) o.st = 'plan';
  else if (d === TODAY || (sh.z <= sh.a && d === addD(TODAY, -1))) o.st = now() > ts(sh.z <= sh.a ? addD(d, 1) : d, sh.z) ? 'absent' : now() > ts(d, sh.a) + RULES().grace * 6e4 ? 'lateNow' : 'wait';
  else o.st = 'absent';
  ACACHE.set(key, o); return o;
}
const AST = { x: ['', 'm'], ok: ['حضر', 'g'], leave: ['إجازة', 'c'], holi: ['إجازة رسمية', 'c'], off: ['راحة', 'm'], none: ['من غير جدول', 'm'], plan: ['', 'm'], absent: ['غياب', 'b'], lateNow: ['لسه موصلش', 'b'], wait: ['لسه ميعاده', 'm'] };
const attPill = o => { const [t, c] = AST[o.st]; return o.open ? '<span class="pill g">موجود دلوقتي</span>' : t ? `<span class="pill ${c}">${o.st === 'leave' ? 'إجازة ' + LEAVES[o.leave.d.t] : t}</span>` : ''; };

/* ---------- payroll ---------- */
const salOn = (e, d) => { const a = ((e.d || {}).sal || []).filter(s => s.from <= d).sort((x, y) => x.from < y.from ? 1 : -1); return a.length ? +a[0].amt : null; };
const tier = (m, r) => m <= r.grace ? 0 : m <= r.q ? .25 : m <= r.h ? .5 : 1;
function advLeft(a, m) { // installment of month m, and what is left after it
  const n = +a.d.n || 1, [y1, m1] = (a.d.from || m).split('-').map(Number), [y, mo] = m.split('-').map(Number), i = (y - y1) * 12 + mo - m1, one = r2(a.d.amt / n);
  if (i < 0) return { due: 0, left: +a.d.amt, i, n };
  const due = i >= n ? 0 : i === n - 1 ? r2(a.d.amt - one * (n - 1)) : one;
  return { due, left: i >= n - 1 ? 0 : r2(a.d.amt - one * (i + 1)), i: i + 1, n };
}
function slipOf(e, m) {
  const c = rec('slip', e.id + ':' + m); if (c) return { ...c.d, st: c.st, rec: c };
  const days = monthDays(m), last = days[days.length - 1], sal = salOn(e, last); if (sal == null) return null;
  const x = e.d || {}, r = RULES(), alw = +x.alw || 0, base = r2(sal + alw), dv = base / 30, it = [];
  const add = (t, amt, n, day) => { if (Math.abs(amt) >= .005) it.push({ t, amt: r2(amt), n: n || '', day: day || '' }); };
  const worked = days.filter(d => inWork(e, d)).length; if (!worked) return null;
  if (worked < days.length) add('أيام قبل التعيين أو بعد ترك العمل', -base * (days.length - worked) / days.length, days.length - worked + ' يوم');
  let ot = 0;
  days.filter(d => d <= TODAY).forEach(d => {
    const o = dayOf(e, d);
    if (o.st === 'absent') add('غياب', -dv * r.absent, dayN(d) + ' ' + fmtD(d), d);
    if (o.st === 'leave' && o.leave.d.t === 'unpaid' && !o.plan.off) add('إجازة من غير مرتب', -dv, fmtD(d), d);
    if (tier(o.late, r)) add('تأخير', -dv * tier(o.late, r), fmtD(d) + '، ' + mins(o.late), d);
    if (tier(o.early, r)) add('خروج بدري', -dv * tier(o.early, r), fmtD(d) + '، ' + mins(o.early), d);
    ot += o.ot;
  });
  if (+r.ot && ot >= 30) add('وقت إضافي', dv / 8 * (ot / 60) * r.ot, mins(ot));
  R('adj').filter(a => a.emp === e.id && a.st === 'ok' && a.day.startsWith(m)).forEach(a => { const v = a.d.days ? dv * a.d.days : +a.d.amt; add(a.d.t === 'cut' ? 'جزاء' : 'مكافأة', a.d.t === 'cut' ? -v : v, a.d.why + (a.d.days ? ' (' + a.d.days + ' يوم)' : ''), a.day); });
  R('adv').filter(a => a.emp === e.id && a.st === 'paid').forEach(a => { const v = advLeft(a, m); if (v.due) add('قسط سلفة', -v.due, `قسط ${v.i} من ${v.n}`); });
  if (+x.ins) add('تأمينات وضرايب', -x.ins);
  const sum = r2(base + it.reduce((s, i) => s + i.amt, 0));
  return { emp: e.id, sal, alw, base, items: it, net: Math.max(0, sum), over: sum < 0 ? -sum : 0 };
}
const advIn = s => -s.items.filter(i => i.t === 'قسط سلفة').reduce((a, i) => a + i.amt, 0);
function leaveDays(e, l) { let n = 0; for (let d = l.day; d <= l.d.to; d = addD(d, 1)) { if (!planOf(e, d).off && !idx().h[d]) n++; } return n; }
function balance(e, t) {
  const y = TODAY.slice(0, 4), all = t === 'annual' && +(e.d || {}).annual ? +e.d.annual : RULES()[t];
  const used = R('leave').filter(l => l.emp === e.id && l.d.t === t && ['ok', 'pending'].includes(l.st) && l.day.startsWith(y)).reduce((s, l) => s + leaveDays(e, l), 0);
  return { all, used, left: all - used };
}

/* ---------- remembered queries (sales, moves, customers) ---------- */
const QC = new Map(); let LATE = false;
function ask(key, fn, a) {
  const c = QC.get(key);
  if (c && (c.busy || Date.now() - c.at < 60000)) return c.v;
  const e = { v: c && c.v, busy: true, at: Date.now() }; QC.set(key, e);
  call(fn, a).then(v => { e.v = v; e.busy = false; if ($('.mask')) { LATE = true; return; } const a = document.activeElement; if (!typing() || (a.type === 'text' && a.dataset.f)) render(true); else a.addEventListener('blur', () => setTimeout(() => $('.mask') || render(true), 50), { once: true }); }).catch(x => { e.busy = false; e.err = errText(x); if (x.code === 'no_session') ended(); else render(true); });
  return e.v;
}
const askErr = k => (QC.get(k) || {}).err;
const loading = k => askErr(k) ? `<p class="empty">${esc(askErr(k))}</p>` : '<p class="empty">بيحمّل...</p>';
const salesQ = (a, b) => { const k = 'sales' + a + b; return [ask(k, 'sc_sales', { p_from: a, p_to: b }), k]; };

/* ---------- UI kit ---------- */
let toastT; function toast(m) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3600); }
let lastFocus = null;
function closeModal() { const m = $('.mask'); if (m) { m.remove(); if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); if (LATE) { LATE = false; setTimeout(() => $('.mask') || render(true)); } } }
function modal(title, body, wide) {
  const f = $('.mask') ? lastFocus : document.activeElement; const o = $('.mask'); if (o) o.remove(); lastFocus = f;
  const m = document.createElement('div'); m.className = 'mask'; m.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="x" data-x aria-label="قفل">✕</button></header>${body}</div>`;
  document.body.append(m); m.addEventListener('mousedown', e => { if (e.target === m) closeModal(); }); m.addEventListener('click', e => { if (e.target.closest('[data-x]')) closeModal(); });
  const i = $('input:not([type=checkbox]),select,textarea', m); if (i && matchMedia('(pointer:fine)').matches) i.focus(); return m;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('.mask')) closeModal(); else document.body.classList.remove('nav'); } });
document.addEventListener('input', e => { const a = e.target; if (/^(decimal|numeric|tel)$/.test(a.inputMode || '') && /[٠-٩۰-۹٫]/.test(a.value)) a.value = toLatin(a.value); }, true);
/* form('title', [{k,l,t,v,o,ph,opt,hint,when}], save) - save gets the values; it may return a message to keep the form open */
function form(title, fields, save, btn = 'حفظ') {
  const fl = fields.filter(Boolean);
  const inp = f => {
    const id = 'f-' + f.k, v = f.v ?? '';
    if (f.t === 'select') return `<select id="${id}">${f.o.map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    if (f.t === 'area') return `<textarea id="${id}" rows="3" placeholder="${esc(f.ph)}">${esc(v)}</textarea>`;
    if (f.t === 'days') return `<div class="chips" id="${id}">${DAYS.map((n, i) => `<label><input type="checkbox" value="${i}" ${(v || []).includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>`;
    if (f.t === 'check') return `<label class="ck"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${esc(f.txt)}</label>`;
    if (f.t === 'num') return `<input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}" placeholder="${esc(f.ph)}">`;
    if (f.t === 'date' || f.t === 'time') return `<input id="${id}" type="${f.t}" value="${esc(v)}">`;
    return `<input id="${id}" autocomplete="off" ${f.ltr ? 'dir="ltr" autocapitalize="none" spellcheck="false"' : ''} value="${esc(v)}" placeholder="${esc(f.ph)}" ${f.list ? `list="${id}-l"` : ''} ${f.im ? `inputmode="${f.im}"` : ''}>${f.list ? `<datalist id="${id}-l">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  };
  const m = modal(title, `<form>${fl.map(f => `<div class="fld ${f.half ? 'half' : ''}" data-k="${f.k}">${f.l ? `<label for="f-${f.k}">${esc(f.l)}${f.opt ? ' <i>اختياري</i>' : ''}</label>` : ''}${f.html || inp(f)}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`).join('')}<p class="ferr" role="alert"></p><footer><button type="button" class="btn" data-x>رجوع</button><button class="btn p">${esc(btn)}</button></footer></form>`);
  const vals = () => { const o = {}; fl.forEach(f => { if (f.html) return; const el = $('#f-' + f.k, m); o[f.k] = f.t === 'check' ? el.checked : f.t === 'days' ? $$('input:checked', el).map(x => +x.value) : f.t === 'num' ? (el.value.trim() === '' ? null : +toLatin(el.value)) : el.value.trim(); }); return o; };
  const upd = ev => { const v = vals(); fl.forEach(f => { const w = $(`[data-k="${f.k}"]`, m); if (f.when) w.hidden = !f.when(v); if (f.live) { const s = $('small', w); if (s) s.textContent = f.live(v); } }); if (ev) { const f = fl.find(x => 'f-' + x.k === ev.target.id); if (f && f.on) f.on(v, (k, val) => { $('#f-' + k, m).value = val; upd(); }); } };
  upd(); $('form', m).addEventListener('input', upd);
  $('form', m).onsubmit = async e => {
    e.preventDefault(); const v = vals(), er = $('.ferr', m), b = $('.btn.p', m); er.textContent = '';
    for (const f of fl) { if (f.html || (f.when && !f.when(v)) || f.t === 'check' || f.t === 'days') continue; if (!f.opt && f.t !== 'select' && (v[f.k] === '' || v[f.k] == null)) { er.textContent = 'اكتب ' + f.l + '.'; $('#f-' + f.k, m).focus(); return; } if (f.t === 'num' && v[f.k] != null && !(v[f.k] >= 0)) { er.textContent = f.l + ' لازم يكون رقم.'; return; } }
    b.disabled = true;
    try { const msg = await save(v); if (typeof msg === 'string' && msg) er.textContent = msg; else if (document.contains(m)) closeModal(); } catch (x) { if (x.code === 'no_session') return ended(); er.textContent = errText(x); } finally { b.disabled = false; }
  };
  return m;
}
async function done(p, msg) { const r = await p; await pull(false); QC.clear(); render(true); if (msg) toast(msg); return r; }
const saveRec = (k, o, msg) => done(call('sc_save', { p: { ...o, k, id: o.id || uid() } }), msg);
function sure(q, txt, go, btn = 'أيوه') { const m = modal(q, `<p class="mut">${esc(txt)}</p><p class="ferr" role="alert"></p><footer><button class="btn" data-x>رجوع</button><button class="btn bad" id="yes">${esc(btn)}</button></footer>`); $('#yes', m).onclick = async e => { e.target.disabled = true; try { await go(); if (document.contains(m)) closeModal(); } catch (x) { $('.ferr', m).textContent = errText(x); e.target.disabled = false; } }; }
/* editor for a list of items with numbers: receiving, requests, waste, recipes */
function linesForm(title, cols, rows, extra, save, btn) {
  const items = R('item').sort((a, b) => a.d.n.localeCompare(b.d.n, 'ar')); if (!items.length) return toast('ضيف الخامات الأول من «الخامات».');
  const row = (l = {}) => `<div class="lrow"><select aria-label="الصنف"><option value="">اختار الصنف</option>${items.map(i => `<option value="${i.id}" ${l.i === i.id ? 'selected' : ''}>${esc(i.d.n)} (${esc(i.d.u)})</option>`).join('')}</select>${cols.map(c => `<input data-c="${c.k}" inputmode="decimal" autocomplete="off" placeholder="${esc(c.l)}" aria-label="${esc(c.l)}" value="${esc(l[c.k] ?? '')}">`).join('')}<button type="button" class="x" data-del aria-label="شيل الصنف">✕</button></div>`;
  const m = form(title, [...(extra || []), { k: '_', l: 'الأصناف', html: `<div id="lrows">${(rows.length ? rows : [{}]).map(row).join('')}</div><button type="button" class="btn sm" id="ladd">+ صنف كمان</button><p class="b" id="ltot"></p>` }], async v => {
    const ls = $$('.lrow', m).map(r => { const o = { i: $('select', r).value }; $$('[data-c]', r).forEach(x => o[x.dataset.c] = x.value.trim() === '' ? null : +toLatin(x.value)); return o; }).filter(l => l.i);
    if (!ls.length) return 'اختار صنف واحد على الأقل.'; if (new Set(ls.map(l => l.i)).size < ls.length) return 'فيه صنف متكرر، اجمعه في سطر واحد.';
    const bad = ls.find(l => cols.some(c => !(l[c.k] >= 0) || l[c.k] === null || (c.k === 'q' && !(l.q > 0)))); if (bad) return 'اكتب أرقام ' + iName(bad.i) + '.';
    return save(v, ls);
  }, btn);
  const tot = () => { if (cols.some(c => c.k === 'p')) $('#ltot', m).textContent = 'الإجمالي ' + money($$('.lrow', m).reduce((s, r) => s + (+toLatin($('[data-c=q]', r).value) || 0) * (+toLatin($('[data-c=p]', r).value) || 0), 0)) + ' ج'; };
  $('#ladd', m).onclick = () => { $('#lrows', m).insertAdjacentHTML('beforeend', row()); }; m.addEventListener('click', e => { if (e.target.matches('[data-del]')) { e.target.parentNode.remove(); tot(); } }); m.addEventListener('input', tot); tot();
  $('.modal', m).classList.add('wide');
}
const tbl = (h, rows, none) => rows.length ? `<div class="scroll"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => Array.isArray(r) ? `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>` : r).join('')}</tbody></table></div>` : `<p class="empty">${none || 'مفيش حاجة هنا لسه.'}</p>`;
const btn = (a, t, c = '', arg = '') => `<button class="btn ${c}" data-a="${a}" data-v="${esc(arg)}">${t}</button>`;
/* filters kept while moving between screens */
const F = {};
const flt = (k, def) => F[k] ?? (F[k] = def);
const sel = (k, o, label) => `<select data-f="${k}" aria-label="${label || ''}">${o.map(([v, n]) => `<option value="${esc(v)}" ${String(F[k]) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const brSel = (k, all = 'كل الفروع', extra = []) => is('bm') ? '' : sel(k, [['', all], ...extra, ...D.branches.map(b => [b.id, b.n])], 'الفرع');
const mSel = k => { flt(k, thisM()); return `<div class="step"><button class="btn sm" data-a="stepM" data-v="${k}:-1" aria-label="الشهر اللي قبله">‹</button><b>${fmtM(F[k])}</b><button class="btn sm" data-a="stepM" data-v="${k}:1" aria-label="الشهر اللي بعده" ${F[k] >= thisM() ? 'disabled' : ''}>›</button></div>`; };
function csv(name, rows) { const s = '\ufeff' + rows.map(r => r.map(c => { let v = String(c ?? ''); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = name + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
