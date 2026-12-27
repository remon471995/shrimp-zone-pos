/* Sample company for the trial copy: runs through the same database functions the real system uses. Every name and number here is made up. */
const SEED_PIN = '1111';
async function seedDemo(db, menu) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
  const j = x => JSON.stringify(x), q = async (t, v) => (await db.query(t, v)).rows;
  const today = (await q('select public.sc_today()::text as d'))[0].d, addD = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
  const m0 = today.slice(0, 7) + '-01', pm = addD(m0, -1).slice(0, 7) + '-01', days = []; for (let d = pm; d <= today; d = addD(d, 1)) days.push(d);
  const off = Object.fromEntries((await q(`select g::date::text as d, extract(epoch from (g::date)::timestamp at time zone 'Africa/Cairo') * 1000 as t from generate_series($1::date, $2::date, interval '1 day') g`, [pm, addD(today, 1)])).map(r => [r.d, +r.t])), nowT = Date.now(), at = (d, h, m = 0) => off[d] + (h * 60 + m) * 6e4;
  const BR = [['sher', 'شيراتون', 30.1031, 31.3703], ['nasr', 'مدينة نصر', 30.0561, 31.3456], ['tag', 'التجمع', 30.0286, 31.4913], ['zayed', 'الشيخ زايد', 30.0419, 30.9876], ['sahel1', 'الساحل 1', 30.8512, 29.0012], ['sahel2', 'الساحل 2', 30.9721, 28.7611]];
  const docs = { settings: { vat: 14, vatIncluded: true, service: 12, serviceOn: { dine: true }, tourism: 1, tourismOn: { dine: true }, depositPct: 50 }, branches: BR.map(([id, n, lat, lng]) => ({ id, n, lat, lng, r: 150 })), areas: [], drivers: [], menu, off: {} };
  for (const k in docs) await q('insert into public.sz_docs (key, data) values ($1, $2) on conflict (key) do update set data = excluded.data', [k, j(docs[k])]);
  await q(`insert into public.sz_staff (id, name, role, branch, pin_hash) select x->>0, x->>1, x->>2, x->>3, extensions.crypt(x->>4, extensions.gen_salt('bf', 4)) from jsonb_array_elements($1::jsonb) x`, [j([['u1', 'المدير العام', 'admin', null, SEED_PIN], ...BR.map(([id, n], i) => ['c' + id, 'كاشير ' + n, 'cash', id, '40' + (10 + i)]), ['mona', 'منى (كول سنتر)', 'call', null, '3010'], ['kar', 'كريم (مشرف)', 'sup', null, '3011']])]);

  // staff
  const E = [];
  const emp = (code, id, n, role, branch, job, sal, shift, offd, o = {}) => E.push({ id, code, n, role, branch, d: { job, phone: '0100000' + String(code).padStart(4, '0'), hire: o.hire || '2025-03-01', sal: [{ from: o.hire || '2025-03-01', amt: sal }], alw: o.alw || 0, ins: o.ins || 0, shift, offd: [offd] } });
  emp(101, 'e-hr', 'سلمى رأفت', 'hr', null, 'مسؤول موارد بشرية', 14000, 'office', 5, { ins: 900 });
  emp(102, 'e-acc', 'هاني عادل', 'acc', null, 'محاسب', 15000, 'office', 5, { ins: 950 });
  emp(103, 'e-store', 'عم سيد فتحي', 'store', null, 'أمين المخزن الرئيسي', 11000, 'office', 5);
  emp(104, 'e-hchef', 'شيف طارق منير', 'chef', null, 'شيف عام', 24000, 'day', 0, { alw: 2000, ins: 1200 });
  const F1 = ['محمود', 'أحمد', 'كريم', 'مصطفى', 'إبراهيم', 'حسن', 'يوسف', 'عمرو', 'مينا', 'خالد', 'وليد', 'بيتر', 'سامح', 'علي', 'رامي', 'شريف', 'هشام', 'ماجد', 'فادي', 'عماد', 'ياسر', 'جمال', 'تامر', 'نادر'], F2 = ['عبد الله', 'السيد', 'حسني', 'جرجس', 'شوقي', 'رمضان', 'فوزي', 'صبحي', 'عزت', 'نبيل', 'راضي', 'كمال', 'حلمي']; let ni = 0; const nm = () => F1[ni % F1.length] + ' ' + F2[(ni++ * 5) % F2.length];
  BR.forEach(([b], i) => {
    const c = 110 + i * 10;
    emp(c, 'e-bm-' + b, i ? nm() : 'نورهان جابر', 'bm', b, 'مدير فرع', 18000, 'day', 1, { alw: 1500, ins: 1000 });
    emp(c + 1, 'e-cln-' + b, i ? nm() : 'عم رجب حامد', 'emp', b, 'عامل نظافة', 6800, 'night', 2);
    emp(c + 2, 'e-chef-' + b, i ? nm() : 'شيف باسم لطفي', 'chef', b, 'شيف', 13000, 'day', 3, { ins: 700 });
    emp(c + 3, 'e-stw-' + b, i ? nm() : 'عصام بدوي', 'emp', b, 'ستيوارد', 7000, 'night', 0);
    emp(c + 4, 'e-wtr-' + b, i ? nm() : 'مينا وجدي', 'emp', b, 'ويتر', 7200, 'day', 2);
    if (i < 3) emp(c + 5, 'e-csh-' + b, nm(), 'emp', b, 'كاشير', 8500, 'night', 4);
  });
  await q(`insert into public.sc_emp (id, code, login, name, role, branch, pin_hash, data) select x->>'id', (x->>'code')::int, 'emp' || (x->>'code'), x->>'n', x->>'role', x->>'branch', extensions.crypt($2, extensions.gen_salt('bf', 4)), x->'d' from jsonb_array_elements($1::jsonb) x`, [j(E), SEED_PIN]);
  const REC = [], rec = (kind, id, o) => REC.push({ kind, id, branch: null, emp: null, day: null, status: null, data: {}, by: 'auto', at: nowT, ...o });
  rec('shift', 'office', { data: { n: 'إداري', a: '09:00', z: '17:00' } });

  // attendance: mostly on time, a few late or absent, one planned absence and one leave
  const SH = { office: [9, 17], day: [10, 18], night: [18, 26] };
  const absent = new Set(['e-stw-sher:' + addD(today, -6), 'e-wtr-nasr:' + addD(today, -3), 'e-cln-tag:' + addD(today, -11), 'e-stw-sher:' + addD(pm, 9), 'e-wtr-sher:' + addD(pm, 16), 'e-csh-nasr:' + addD(today, -1)]), lv = { 'e-wtr-sher': [addD(today, -13), addD(today, -11)], 'e-chef-nasr': [addD(today, -1), addD(today, 1)] };
  const mk = (e, d, k, t) => t < nowT && rec('punch', 'p-' + e.id + '-' + d + '-' + k, { emp: e.id, branch: e.branch, day: d, by: e.id, at: t, data: { k, at: t, dist: ri(8, 70), acc: ri(8, 30) } });
  E.forEach(e => days.forEach(d => {
    const [a, z] = SH[e.d.shift], l = lv[e.id]; if (e.d.offd.includes(dow(d)) || absent.has(e.id + ':' + d) || (l && d >= l[0] && d <= l[1])) return;
    if (d === today && ['e-wtr-sher', 'e-hr'].includes(e.id)) return;      // left for the visitor to try
    const r = rnd(), late = r < .035 ? ri(65, 100) : r < .13 ? ri(18, 48) : ri(-14, 12), ti = at(d, a, late), to = at(d, z, ri(0, 14)); mk(e, d, 'in', ti); if (ti < nowT) mk(e, d, 'out', to);
  }));
  rec('leave', 'l1', { emp: 'e-wtr-sher', branch: 'sher', day: lv['e-wtr-sher'][0], status: 'ok', by: 'e-wtr-sher', at: at(addD(today, -16), 12), data: { t: 'annual', to: lv['e-wtr-sher'][1], why: 'سفر مع الأسرة', stage: 'done', steps: [{ by: 'e-bm-sher', ok: true, at: at(addD(today, -16), 15) }, { by: 'e-hr', ok: true, at: at(addD(today, -15), 11) }] } });
  rec('leave', 'l2', { emp: 'e-chef-nasr', branch: 'nasr', day: lv['e-chef-nasr'][0], status: 'ok', by: 'e-chef-nasr', at: at(addD(today, -1), 8), data: { t: 'sick', to: lv['e-chef-nasr'][1], why: 'تعب ومعايا روشتة', stage: 'done', steps: [{ by: 'e-hr', ok: true, at: at(addD(today, -1), 9) }] } });
  rec('leave', 'l3', { emp: 'e-stw-sher', branch: 'sher', day: addD(today, 4), status: 'pending', by: 'e-stw-sher', at: nowT - 5 * 36e5, data: { t: 'casual', to: addD(today, 4), why: 'فرح أخويا', stage: 'bm' } });
  rec('leave', 'l4', { emp: 'e-store', day: addD(today, 8), status: 'pending', by: 'e-store', at: nowT - 9 * 36e5, data: { t: 'annual', to: addD(today, 10), why: '', stage: 'hr' } });
  rec('adv', 'a2', { emp: 'e-wtr-sher', branch: 'sher', day: today, status: 'pending', by: 'e-wtr-sher', at: nowT - 3 * 36e5, data: { amt: 1500, n: 3, why: 'مصاريف مدرسة' } });
  rec('adj', 'j1', { emp: 'e-stw-sher', branch: 'sher', day: addD(today, -5), status: 'pending', by: 'e-bm-sher', at: at(addD(today, -5), 14), data: { t: 'cut', days: 1, why: 'غياب من غير إذن' } });
  rec('adj', 'j2', { emp: 'e-chef-sher', branch: 'sher', day: addD(pm, 20), status: 'ok', by: 'e-hr', at: at(addD(pm, 20), 13), data: { t: 'bonus', amt: 1000, why: 'أحسن مطبخ في الشهر' } });
  rec('ask', 'k1', { emp: 'e-cln-sher', branch: 'sher', day: addD(today, -1), status: 'open', by: 'e-cln-sher', at: at(addD(today, -1), 20), data: { to: 'hr', txt: 'محتاج يونيفورم جديد، القديم اتقطع.' } });
  rec('ask', 'k2', { emp: 'e-wtr-sher', branch: 'sher', day: addD(today, -4), status: 'done', by: 'e-wtr-sher', at: at(addD(today, -4), 13), data: { to: 'bm', txt: 'ينفع أبدّل راحة الأسبوع الجاي؟', reply: 'تمام، اتبدلت في الجدول.', steps: [{ by: 'e-bm-sher', ok: true, at: at(addD(today, -4), 15) }] } });
  rec('ann', 'n1', { day: addD(today, -1), by: 'e-hr', at: at(addD(today, -1), 12), data: { n: 'صرف المرتبات', txt: 'المرتبات هتتصرف يوم 1 في الشهر بعد مراجعة الحضور. راجع أيامك من «مرتبي وسلفي».' } });
  rec('ann', 'n2', { day: today, branch: 'sher', by: 'e-bm-sher', at: nowT - 4 * 36e5, data: { n: 'حجز كبير بكرة', txt: 'عندنا حجز 40 فرد الساعة 8. كله يبقى موجود قبلها بساعة.' } });
  const T = (id, n, o, d = {}) => rec('task', id, { by: 'e-bm-sher', branch: 'sher', at: nowT - 864e5, ...o, data: { n, done: {}, ...d } });
  T('t1', 'سجّل حرارة التلاجات', {}, { role: 'chef', daily: true, txt: 'مرتين: أول الشيفت وآخره' }); T('t2', 'لف على الأبواب والطفايات', {}, { role: 'emp', daily: true }); T('t3', 'نضّف شفاط المطبخ', { emp: 'e-stw-sher', day: addD(today, 1) }); T('t4', 'جهّز ترابيزة 12 لحجز بكرة', { emp: 'e-wtr-sher', day: today }); T('t5', 'اجرد التلاجة الكبيرة', { emp: 'e-store', branch: null, by: 'own-u1', day: addD(today, 2) }); T('t6', 'راجع عقود الموظفين الجداد', { emp: 'e-hr', branch: null, by: 'own-u1', day: addD(today, 3) }); T('t7', 'ابعت كشف الموردين', { emp: 'e-acc', branch: null, by: 'own-u1', day: addD(today, -1) });

  // ingredients, recipes, suppliers
  const I = [['shrimp', 'جمبري وسط', 'كيلو', 40, 6, 420], ['jumbo', 'جمبري جامبو', 'كيلو', 25, 4, 680], ['fillet', 'فيليه سمك', 'كيلو', 20, 4, 210], ['squid', 'سبيط', 'كيلو', 20, 4, 260], ['mussel', 'بلح بحر', 'كيلو', 15, 3, 120], ['rice', 'أرز', 'كيلو', 80, 12, 34], ['pasta', 'مكرونة', 'كيلو', 40, 6, 38], ['oil', 'زيت قلي', 'لتر', 60, 10, 72], ['crumb', 'خلطة كرسبي', 'كيلو', 30, 5, 65], ['cream', 'كريمة طبخ', 'لتر', 25, 4, 145], ['potato', 'بطاطس', 'كيلو', 60, 10, 22], ['bread', 'عيش ساندوتش', 'قطعة', 200, 40, 4], ['tahini', 'طحينة', 'كيلو', 15, 3, 110], ['soda', 'مشروب غازي', 'علبة', 240, 48, 14], ['box', 'علب دليفري', 'قطعة', 500, 80, 5]];
  I.forEach(([id, n, u, min, bmin]) => rec('item', id, { data: { n, u, min, bmin } }));
  const RC = { meals: [['shrimp', .28], ['rice', .2], ['oil', .1], ['crumb', .08]], mini: [['shrimp', .35], ['jumbo', .1], ['mussel', .1], ['rice', .25], ['oil', .12]], trays: [['shrimp', .9], ['jumbo', .3], ['fillet', .35], ['squid', .25], ['rice', .7], ['oil', .3], ['crumb', .2]], tagines: [['shrimp', .22], ['squid', .15], ['cream', .12]], soup: [['shrimp', .1], ['cream', .15]], pasta: [['pasta', .18], ['shrimp', .16], ['cream', .14]], rice: [['rice', .3]], sand: [['shrimp', .14], ['bread', 1], ['oil', .05], ['crumb', .04]], starters: [['potato', .3], ['oil', .06]], salads: [['tahini', .07]], drinks: [['soda', 1]] };
  const VAR = []; menu.cats.forEach(c => c.items.forEach((i, x) => { const ps = i.p.map((p, k) => [+p, k]).filter(([p]) => p > 0); ps.forEach(([p, k]) => { const v = { cat: c.id, id: i.id, n: i.n, l: ps.length > 1 ? (c.vl[k] || '') : '', p, w: { trays: 5, meals: 7, sand: 6, mini: 4, drinks: 9, salads: 3, starters: 5 }[c.id] || 3 }; v.w = Math.max(.2, v.w * (1.9 - x * .28)); VAR.push(v); if (RC[c.id] && !(c.id === 'soup' && x > 3) && !(c.id === 'salads' && x > 5)) rec('recipe', 'r-' + i.id.replace(':', '-') + '-' + k, { data: { key: i.id + '|' + v.l, n: i.n, l: v.l, lines: RC[c.id].map(([a, q]) => ({ i: a, q })) } }); }); }));
  [['s1', 'شركة البحر الأزرق', 'جمبري وسمك'], ['s2', 'النيل للمواد الغذائية', 'أرز ومكرونة وزيت وصوصات'], ['s3', 'الأمل للتعبئة', 'علب وعيش ومشروبات']].forEach(([id, n, what], i) => rec('sup', id, { data: { n, what, phone: '0100000200' + i } }));
  rec('conf', 'auto', { data: { from: m0 }, by: 'own-u1' });
  await q(`insert into public.sc_rec (kind, id, branch, emp, day, status, data, who, created_at) select x->>'kind', x->>'id', x->>'branch', x->>'emp', (x->>'day')::date, x->>'status', x->'data', x->>'by', to_timestamp((x->>'at')::float8 / 1000) from jsonb_array_elements($1::jsonb) x on conflict (kind, id) do update set data = excluded.data`, [j(REC)]);

  // orders, customers and cashier shifts of the branches system
  const wt = VAR.reduce((a, v) => a + v.w, 0), item = () => { let r = rnd() * wt; return VAR.find(v => (r -= v.w) <= 0) || VAR[0]; }, CN = ['أستاذ رفعت', 'مدام هالة', 'دكتور سمير', 'أستاذة ريهام', 'مهندس ضياء', 'مدام نجلاء', 'أستاذ فؤاد', 'حاج عوض', 'مدام منال', 'أستاذ شادي', 'دكتورة إيمان', 'أستاذ معتز'];
  const CU = CN.map((n, i) => ({ phone: '010000003' + String(i).padStart(2, '0'), n })), OR = [], SF = [], W = { sher: 9, nasr: 10, tag: 8, zayed: 6, sahel1: 2, sahel2: 2 }; let no = 0;
  days.forEach(d => BR.forEach(([b]) => {
    const n = Math.max(1, Math.round(W[b] * ([4, 5].includes(dow(d)) ? 1.5 : 1) * (.75 + rnd() * .5))); let cash = 0;
    for (let k = 0; k < n; k++) {
      const t = at(d, 12, ri(0, 690)); if (t > nowT) continue; const ty = pick(['dine', 'dine', 'delivery', 'delivery', 'pickup']), lines = [], c = ty === 'dine' ? null : pick(CU);
      for (let z = ri(1, 4); z--;) { const v = item(), x = lines.find(l => l.id === v.id && l.l === v.l); if (x) x.q++; else lines.push({ id: v.id, n: v.n, l: v.l, p: v.p, q: v.cat === 'drinks' ? ri(1, 4) : 1 }); }
      const o = { id: 'demo' + ++no, type: ty, branch: b, status: rnd() < .03 ? 'cancel' : 'done', at: t, closedAt: Math.min(nowT, t + ri(30, 80) * 6e4), lines, src: ty === 'delivery' ? 'call' : 'pos', pay: { m: pick(['cash', 'cash', 'card', 'instapay']) } }; if (c) o.cust = c; if (ty === 'delivery') o.fee = pick([25, 30, 35, 40]); o.by = ty === 'delivery' ? 'mona' : 'c' + b; if (rnd() < .06) o.disc = { kind: 'pct', val: 10 }; OR.push(o); if (o.pay.m === 'cash') cash += lines.reduce((s, l) => s + l.p * l.q, 0);
    }
    if (d < today && d >= addD(today, -8)) { const diff = rnd() < .3 ? pick([-50, -20, 10, -115]) : 0; SF.push({ id: 'sh-' + b + '-' + d, branch: b, staff: 'c' + b, data: { n: 'كاشير', openAt: at(d, 11), closeAt: at(d, 23, 55), float: 500, total: cash, nOrders: n, counted: { cash: Math.max(500, cash + 500 + diff) }, diff: { cash: diff } } }); }
  }));
  // a few regulars who stopped, and a couple of odd days for the alerts screen
  const LC = ['مدام سهام', 'أستاذ وائل', 'دكتور هشام', 'أستاذة داليا', 'مهندس طارق'].map((n, i) => ({ phone: '011000004' + String(i).padStart(2, '0'), n })); LC.forEach((c, i) => { for (let k = 0; k < 2 + i; k++) { const v = item(), t = nowT - (34 + i * 9 + k * 6) * 864e5; OR.push({ id: 'old' + i + k, type: 'delivery', branch: BR[i % 4][0], status: 'done', at: t, closedAt: t + 36e5, lines: [{ id: v.id, n: v.n, l: v.l, p: v.p, q: 2 }], src: 'call', fee: 30, by: 'mona', cust: c, pay: { m: 'cash' } }); } });
  const AU = [], hit = (b, d, n, f) => OR.filter(o => o.branch === b && o.by === 'c' + b && o.status === 'done' && !o.disc && dayAt(o.at) === d).slice(0, n).forEach(f), dayAt = t => days.find(d => t >= off[d] && t < off[addD(d, 1)]) || '', au = (action, o, d, by = o.by) => AU.push({ k: 'k' + AU.length, at: o.at + 24e5, user: 'kar', action, oid: o.id, branch: o.branch, details: d, pushedBy: by });
  OR.filter(o => o.status === 'cancel').forEach(o => { o.cancel = { by: 'kar', reason: 'العميل غيّر رأيه', at: o.at + 24e5 }; au('إلغاء أوردر', o, 'العميل غيّر رأيه'); });
  hit('nasr', addD(today, -2), 4, (o, i) => { o.status = 'cancel'; o.times = i < 1 ? { prep: o.at, ready: o.at + 9e5 } : { prep: o.at }; o.cancel = { by: 'kar', reason: ['العميل مشي', 'غلطة في الطلب', 'اتكرر', 'العميل مشي'][i], at: o.at + 24e5 }; au('إلغاء أوردر', o, o.cancel.reason); });
  hit('tag', addD(today, -3), 1, o => { o.disc = { kind: 'pct', val: 40, reason: 'قريب صاحب المكان', by: 'kar' }; au('خصم', o, '40%'); });
  OR.filter(o => o.disc && !o.disc.by).forEach(o => { o.disc.by = 'kar'; o.disc.reason = 'عميل دايم'; au('خصم', o, '10%'); });
  OR.filter(o => o.cust === CU[0] && o.status === 'done' && !o.disc).slice(-1).forEach(o => { o.disc = { kind: 'amt', val: 40, pts: 80, reason: 'نقاط العميل (80)', by: o.by }; });
  await q(`insert into public.sz_docs (key, data) values ('points', $1)`, [j({ on: true, per: 10, val: .5, min: 50, rates: [{ from: off[pm], per: 10 }] })]);
  await q(`insert into public.sz_audit (at, data) select to_timestamp((x->>'at')::float8 / 1000), x from jsonb_array_elements($1::jsonb) x`, [j(AU)]);
  await q(`insert into public.sz_customers (phone, data) select x->>'phone', x from jsonb_array_elements($1::jsonb) x`, [j([...CU, ...LC].map(c => ({ ...c, addrs: [], note: '' })))]);
  await q(`insert into public.sz_orders (id, branch, status, src, data, created_at, updated_at) select x->>'id', x->>'branch', x->>'status', x->>'src', x, to_timestamp((x->>'at')::float8 / 1000), to_timestamp((x->>'closedAt')::float8 / 1000) from jsonb_array_elements($1::jsonb) x`, [j(OR)]);
  await q(`insert into public.sz_shifts (id, branch, staff_id, closed, data, created_at) select x->>'id', x->>'branch', x->>'staff', true, x->'data', to_timestamp((x->'data'->>'openAt')::float8 / 1000) from jsonb_array_elements($1::jsonb) x`, [j(SF)]);

  // papers: most in order, a few about to run out
  const dx = { 'e-chef-sher': 12, 'e-stw-sher': -4, 'e-wtr-nasr': 25, 'e-chef-tag': 6, 'e-wtr-sher': 19 }; E.forEach((e, i) => { if (['e-stw-zayed', 'e-wtr-tag', 'e-stw-sahel1'].includes(e.id)) return; e.d.docs = { ...(e.branch ? { health: addD(today, dx[e.id] ?? 60 + (i * 37) % 280) } : {}), contract: addD(today, e.id === 'e-store' ? 21 : 120 + (i * 53) % 400) }; });
  await q(`update public.sc_emp e set data = e.data || jsonb_build_object('docs', x->'d') from jsonb_array_elements($1::jsonb) x where e.id = x->>'id'`, [j(E.filter(e => e.d.docs).map(e => ({ id: e.id, d: e.d.docs })))]);

  // stock: prices first, then the month's sales leave the branches, then deliveries cover them
  await q(`insert into public.sc_stock (loc, item, qty, avg) select l, x->>0, 0, (x->>5)::numeric from jsonb_array_elements($1::jsonb) x cross join unnest($2::text[]) l`, [j(I), ['main', ...BR.map(b => b[0])]]);
  const tok = (await q('select public.sc_signin(\'emp1\', $1) as r', [SEED_PIN]))[0].r.token; await q('select public.sc_auto($1::uuid)', [tok]);
  const need = await q(`select loc, item, qty::float8 as q, avg::float8 as c from public.sc_stock where loc <> 'main'`), MV = [], SUP = { shrimp: 's1', jumbo: 's1', fillet: 's1', squid: 's1', mussel: 's1', bread: 's3', soda: 's3', box: 's3' }, sum = {}, r1 = x => Math.round(x * 10) / 10;
  const wks = []; for (let d = m0; d < today; d = addD(d, 7)) wks.push(d); if (!wks.length) wks.push(today);
  need.forEach(n => { const I0 = I.find(i => i[0] === n.item), t = Math.ceil(-n.q + I0[4] * (n.loc === 'sher' && ['shrimp', 'cream'].includes(n.item) ? .6 : n.item === 'shrimp' && n.loc !== 'zayed' ? .9 : ['bread', 'soda'].includes(n.item) && ['sher', 'nasr', 'tag'].includes(n.loc) ? .15 : 1.4 + rnd() * 2)); sum[n.item] = (sum[n.item] || 0) + t; wks.forEach((d, i) => { const part = i === wks.length - 1 ? r1(t - r1(t / wks.length) * (wks.length - 1)) : r1(t / wks.length); if (part > 0) MV.push([d, 'main', n.item, -part, n.c, 'ship', 'x-' + n.loc + i, n.loc], [d, n.loc, n.item, part, n.c, 'recv', 'x-' + n.loc + i, null]); }); });
  const BL = {}; I.forEach(([id, , , min, , c]) => { const t = Math.ceil((sum[id] || 0) + min * (['squid', 'tahini'].includes(id) ? .7 : 1.8)); wks.forEach((d, i) => { const part = i === wks.length - 1 ? r1(t - r1(t / wks.length) * (wks.length - 1)) : r1(t / wks.length); if (part <= 0) return; const s2 = SUP[id] || 's2', k = 'b-' + s2 + '-' + i; (BL[k] = BL[k] || { sup: s2, day: d, i, lines: [] }).lines.push({ i: id, q: part, p: c }); MV.unshift([d, 'main', id, part, c, 'in', 'bill:' + k, null]); }); });
  [['shrimp', 1.5, 'waste', 'تلف في التخزين، اتأخر برة التلاجة'], ['fillet', .8, 'waste', 'تلف في التخزين، التغليف كان مفتوح'], ['rice', 3, 'use', 'وجبات الموظفين'], ['potato', 4, 'use', 'وجبات الموظفين']].forEach(([i, q0, t, why], k) => MV.push([addD(today, -Math.min(k + 1, days.length - 1)), 'sher', i, -q0, I.find(x => x[0] === i)[5], t, 'w' + k, why]));
  const WH = ['تلف في التخزين', 'صلاحيته انتهت', 'غلط في التحضير', 'رجع من زبون', 'وقع أو اتكسر'], quiet = []; const wd = days.filter(d => d >= m0);
  wd.forEach(d => BR.forEach(([b], bi) => { if (b === 'sher' && d > addD(today, -5) && d !== today) return; if ((d === today && bi > 1) || (b === 'tag' && d === addD(today, -2))) return; const h = (new Date(d + 'T12:00:00Z').getUTCDate() * 7 + bi * 5) % 9; if (d === today || h < 4) { quiet.push([b, d]); return; } const it = ['potato', 'shrimp', 'rice', 'cream', 'squid'][(h + bi) % 5]; MV.push([d, b, it, -[1.2, .3, .8, .4, .25][(h + bi) % 5], I.find(x => x[0] === it)[5], 'waste', 'wd-' + b + d, WH[(h * 3 + bi) % 5]]); }));
  const who = { in: 'e-store', ship: 'e-store', recv: 'e-bm-sher', waste: 'e-chef-sher', use: 'e-chef-sher' };
  await q(`insert into public.sc_move (day, at, loc, item, qty, cost, type, ref, note, who) select (x->>0)::date, ((x->>0)::date + time '11:00') at time zone 'Africa/Cairo', x->>1, x->>2, (x->>3)::numeric, (x->>4)::numeric, x->>5, x->>6, x->>7, x->>8 from jsonb_array_elements($1::jsonb) x`, [j(MV.map(m => [...m, m[5] === 'recv' ? 'e-bm-' + m[1] : m[5] === 'waste' ? 'e-chef-' + m[1] : who[m[5]]]))]);
  await q('update public.sc_stock s set qty = (select coalesce(sum(m.qty), 0) from public.sc_move m where m.loc = s.loc and m.item = s.item)');
  await q(`insert into public.sc_rec (kind, id, branch, day, data, who, created_at) select 'wday', x->>0 || ':' || (x->>1), x->>0, (x->>1)::date, '{}', 'e-chef-' || (x->>0), least(now(), ((x->>1)::date + time '22:00') at time zone 'Africa/Cairo') from jsonb_array_elements($1::jsonb) x`, [j(quiet)]);
  const cd = addD(today, -1) < m0 ? today : addD(today, -1), gap = { shrimp: -1.4, jumbo: -.5, oil: -2, rice: .6, box: -7, cream: -.3 };   // two places already counted this month
  for (const [l, by, id] of [['nasr', 'e-bm-nasr', 'cnt1'], ['main', 'e-store', 'cnt2']]) {
    const st = await q(`select item, qty::float8 as q, avg::float8 as c from public.sc_stock where loc = $1`, [l]), ls = st.map(x => ({ i: x.item, b: x.q, q: Math.max(0, Math.round((x.q + (gap[x.item] || 0) * (l === 'main' ? .5 : 1)) * 1000) / 1000) }));
    await q(`insert into public.sc_rec (kind, id, branch, day, status, data, who, created_at) values ('cnt', $1, nullif($2, 'main'), $3, 'ok', $4, $5, least(now(), ($3::date + time '23:00') at time zone 'Africa/Cairo'))`, [id, l, cd, j({ lines: ls, cost: Object.fromEntries(st.map(x => [x.item, x.c])) }), by]);
    await q(`insert into public.sc_move (day, at, loc, item, qty, cost, type, ref, who) select $1::date, least(now(), ($1::date + time '23:00') at time zone 'Africa/Cairo'), $2, x->>'i', (x->>'q')::numeric - (x->>'b')::numeric, ($3::jsonb->>(x->>'i'))::numeric, 'count', $4, $5 from jsonb_array_elements($6::jsonb) x where (x->>'q')::numeric <> (x->>'b')::numeric`, [cd, l, j(Object.fromEntries(st.map(x => [x.item, x.c]))), id, by, j(ls)]);
  }
  await q('update public.sc_stock s set qty = (select coalesce(sum(m.qty), 0) from public.sc_move m where m.loc = s.loc and m.item = s.item)');
  const R2 = [], r2 = (kind, id, o) => R2.push({ kind, id, branch: null, emp: null, day: null, status: 'ok', data: {}, by: 'e-acc', ...o }), money = x => Math.round(x * 100) / 100; let cid = 0; const cash = (day, dir, amt, acc, cat, note, o = {}) => r2('cash', 'c' + ++cid, { day, ...o, data: { dir, amt: money(amt), acc, cat, note, ...(o.ref ? { ref: o.ref } : {}) } });
  Object.entries(BL).forEach(([k, b], i) => { const total = money(b.lines.reduce((s, l) => s + l.q * l.p, 0)); r2('bill', k, { day: b.day, by: 'e-store', data: { sup: b.sup, no: String(2100 + i * 7), total, lines: b.lines, loc: 'main' } }); if (b.i < wks.length - 1) cash(addD(b.day, 3) > today ? today : addD(b.day, 3), 'out', total, 'bank', 'موردين', '', { ref: 'bill:' + k }); });
  const inc = {}; OR.filter(o => o.status === 'done').forEach(o => { const d = [...days].reverse().find(d => off[d] <= o.at), t = o.lines.reduce((s, l) => s + l.p * l.q, 0) * (o.type === 'dine' ? 1.11 : 1) + (o.fee || 0); inc[d] = inc[d] || [0, 0]; inc[d][o.pay.m === 'cash' ? 0 : 1] += t; });
  cash(pm, 'in', 60000, 'safe', 'إيداع من الإدارة', 'رصيد أول المدة'); cash(pm, 'in', 250000, 'bank', 'إيداع من الإدارة', 'رصيد أول المدة');
  days.filter(d => d < today && inc[d]).forEach(d => { cash(d, 'in', inc[d][0], 'safe', 'توريد مبيعات', 'كاش الفروع'); cash(d, 'in', inc[d][1], 'bank', 'توريد مبيعات', 'فيزا وإنستاباي'); });
  [pm, m0].forEach(m => { const x = n => addD(m, n) > today ? today : addD(m, n); [['sher', 45000], ['nasr', 38000], ['tag', 52000], ['zayed', 40000], ['sahel1', 16000], ['sahel2', 16000]].forEach(([b, a]) => cash(x(0), 'out', a, 'bank', 'إيجار', '', { branch: b })); BR.forEach(([b], i) => cash(x(6), 'out', 4200 + i * 310, 'safe', 'كهرباء ومياه وغاز', '', { branch: b })); cash(x(8), 'out', 9000, 'bank', 'تسويق', 'إعلانات فيسبوك'); cash(x(4), 'out', 1850, 'safe', 'أدوات ونظافة', '', { branch: 'nasr' }); });
  cash(addD(today, -2), 'out', 1200, 'safe', 'صيانة', 'تصليح ديب فريزر', { branch: 'tag' });
  r2('cash', 'cp1', { day: today, branch: 'sher', status: 'pending', by: 'e-bm-sher', data: { dir: 'out', amt: 650, acc: 'safe', cat: 'صيانة', note: 'تصليح التكييف' } });
  r2('adv', 'a1', { emp: 'e-chef-sher', branch: 'sher', day: addD(pm, 11), status: 'paid', by: 'e-chef-sher', data: { amt: 3000, n: 3, why: 'علاج', from: pm.slice(0, 7), steps: [{ by: 'e-hr', ok: true, at: at(addD(pm, 11), 15) }] } }); cash(addD(pm, 12), 'out', 3000, 'safe', 'سلف', 'شيف باسم لطفي', { ref: 'adv:a1', emp: 'e-chef-sher', branch: 'sher' });
  r2('sreq', 'q1', { branch: 'sher', day: today, status: 'new', by: 'e-chef-sher', data: { lines: [{ i: 'shrimp', q: 12 }, { i: 'cream', q: 6 }], note: 'محتاجينهم قبل حجز بكرة' } });
  r2('sreq', 'q2', { branch: 'nasr', day: today, status: 'sent', by: 'e-chef-nasr', data: { lines: [{ i: 'rice', q: 20, s: 20, c: 34 }], note: '' } });
  await q(`insert into public.sc_rec (kind, id, branch, emp, day, status, data, who, created_at) select x->>'kind', x->>'id', x->>'branch', x->>'emp', (x->>'day')::date, x->>'status', x->'data', x->>'by', least(now(), ((x->>'day')::date + time '12:00') at time zone 'Africa/Cairo') from jsonb_array_elements($1::jsonb) x`, [j(R2)]);
  await q(`insert into public.sc_move (day, loc, item, qty, cost, type, ref, note, who) values (public.sc_today(), 'main', 'rice', -20, 34, 'ship', 'q2', 'nasr', 'e-store')`); await q(`update public.sc_stock set qty = qty - 20 where loc = 'main' and item = 'rice'`);
  await q('delete from public.sc_sessions'); await q('delete from public.sc_audit');
}
if (typeof module !== 'undefined') module.exports = { seedDemo, SEED_PIN };
