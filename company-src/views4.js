/* Alerts for the owner, customer points, customers who stopped ordering, what each branch needs to buy. */

/* ---------- mistakes and theft: worked out on the server from the branches system's own log ---------- */
const alertsQ = (a, z) => { const k = 'al' + a + z; return is('owner') ? [ask(k, 'sc_alerts', { p_from: a, p_to: z }), k] : [null, k]; };
const seenAl = x => !!rec('alrt', 'seen:' + x.id);
const newAlerts = () => { const [r] = alertsQ(addD(TODAY, -6), TODAY); return r ? r.al.filter(x => !seenAl(x)) : []; };
const nAr = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n + ' ' + (n <= 10 ? few : many);
const AL = {
  cancel: ['b', 'أوردرات ملغية كتير', x => `${nAr(x.n, 'أوردر واحد اتلغى', 'أوردرين اتلغوا', 'أوردرات اتلغت', 'أوردر اتلغى')} في يوم واحد، قيمتهم ${money(x.v)} ج`],
  late: ['b', 'إلغاء بعد ما الأكل جهز', x => `أوردر #${x.ev[0].no} بـ ${money(x.v)} ج اتلغى بعد ما خرج من المطبخ${x.ev[0].why ? '. السبب المكتوب: ' + esc(x.ev[0].why) : ''}`],
  disc: ['w', 'خصومات كتير', x => `${nAr(x.n, 'فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة')} في يوم واحد عليها خصم أو متشال منها ضرايب أو خدمة${x.v ? '، والخصم ' + money(x.v) + ' ج' : ''}`],
  big: ['w', 'خصم كبير', x => `خصم ${x.n}% على فاتورة #${x.ev[0].no}، يعني ${money(x.v)} ج${x.ev[0].why ? '. السبب المكتوب: ' + esc(x.ev[0].why) : ''}`],
  short: ['b', 'عجز في الوردية', x => `الدرج ناقص ${money(x.v)} ج عن المفروض`],
  over: ['w', 'زيادة في الوردية', x => `الدرج زايد ${money(x.v)} ج عن المفروض. ممكن تكون فاتورة متسجلتش`],
  phone: ['w', 'رقم عميل متكرر', x => `نفس رقم الموبايل (<bdi dir="ltr">${esc(x.ev[0].ph)}</bdi>) على ${x.n} فواتير في يوم واحد. ممكن حد بيجمع نقاط لنفسه`],
  neg: ['b', 'نقاط أكتر من الرصيد', x => `العميل <bdi dir="ltr">${esc(x.ev[0].ph)}</bdi> استخدم ${x.n} نقطة زيادة عن رصيده`],
};
const alCard = (x, nm) => { const [c, t, f] = AL[x.t], s = seenAl(x); return `<article class="card al ${s ? 'seen' : ''}"><div class="row"><b><span class="pill ${c}">${t}</span> ${x.who ? esc(nm[x.who] || 'مستخدم اتشال') : ''}</b><small>${x.b ? esc(bName(x.b)) + '، ' : ''}${dayN(x.day)} ${fmtD(x.day)}</small></div><p>${f(x)}.</p><div class="acts">${x.ev.length && x.ev[0].no || x.ev[0].df ? btn('alV', 'التفاصيل', 'sm', x.id) : ''}${s ? btn('alU', 'رجّعه جديد', 'sm', x.id) : btn('alS', 'راجعته', 'sm p', x.id)}</div></article>`; };
V.alerts = () => {
  flt('alN', '7'); flt('alT', 'new'); flt('alW', ''); const [r, k] = alertsQ(addD(TODAY, 1 - F.alN), TODAY), right = sel('alN', [['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوم'], ['90', 'آخر 90 يوم']], 'الفترة') + btn('alR', 'حدود التنبيه');
  if (!r) return head('التنبيهات', right) + loading(k);
  const by = r.al.filter(x => !F.alW || x.who === F.alW), nw = by.filter(x => !seenAl(x)), l = F.alT === 'new' ? nw : by, pe = r.people.map(p => ({ ...p, bad: p.cv + p.dv - p.sv })).filter(p => p.cn || p.dn || p.sv || p.ov).sort((a, b) => b.bad - a.bad), s = f => pe.reduce((t, p) => t + p[f], 0);
  return head('التنبيهات', right, 'حاجات غريبة تستاهل تسأل عنها. مش معناها إن فيه سرقة، ممكن يبقى ليها سبب.') + `<div class="kpis">${kpi('لسه مراجعتهاش', r.al.filter(x => !seenAl(x)).length, '', r.al.some(x => !seenAl(x)) ? 'bad' : '')}${kpi('أوردرات اتلغت', s('cn'), egp(s('cv')) + ' ج')}${kpi('خصومات وشيل ضرايب', s('dn'), egp(s('dv')) + ' ج')}${kpi('عجز الدرج', egp(-s('sv')) + ' ج', '', s('sv') < 0 ? 'warn' : '')}</div>
  <div class="flt">${sel('alT', [['new', 'الجديد بس'], ['all', 'الكل']], 'الحالة')}${sel('alW', [['', 'كل الموظفين'], ...pe.map(p => [p.who, p.n])], 'الموظف')}${nw.length > 1 ? btn('alAll', 'راجعت الكل', 'sm') : ''}</div>
  ${l.length ? `<div class="als">${l.map(x => alCard(x, r.names)).join('')}</div>` : `<section class="card"><p class="empty">${by.length ? 'راجعت كل التنبيهات.' : 'مفيش تنبيهات في الفترة دي.'}</p></section>`}
  <section class="card"><h2>كل موظف في الفترة</h2>${tbl(['الموظف', 'المكان', 'أوردرات عملها', 'ملغي', 'قيمة الملغي', 'خصومات', 'قيمتها', 'عجز', 'زيادة'], pe.map(p => [`<b>${esc(p.n)}</b>`, p.b ? esc(bName(p.b)) : 'كل الفروع', p.o, p.cn, money(p.cv), p.dn, money(p.dv), p.sv ? `<b class="neg">${money(-p.sv)}</b>` : '0', p.ov ? money(p.ov) : '0']), 'مفيش إلغاء ولا خصومات ولا فروق درج في الفترة دي.')}<p class="mut">الاسم هو الموظف اللي كان داخل على الجهاز وقتها، مش المشرف اللي وافق.</p></section>`;
};
const alFind = id => { for (const [k, c] of QC) if (k.startsWith('al') && c.v && c.v.al) { const x = c.v.al.find(y => y.id === id); if (x) return [x, c.v.names]; } };
const alMark = (ids, on, msg) => done(call('sc_alert_set', { p: { seen: ids, on } }), msg);
A.alS = id => alMark([id], true, 'اتعلّم إنك راجعته.');
A.alU = id => alMark([id], false, 'رجع في الجديد.');
A.alAll = () => { const [r] = alertsQ(addD(TODAY, 1 - F.alN), TODAY), ids = r.al.filter(x => !seenAl(x) && (!F.alW || x.who === F.alW)).map(x => x.id); return sure('تعلّم على ' + ids.length + ' تنبيه إنك راجعتهم؟', 'هيفضلوا موجودين في «الكل».', async () => { for (let i = 0; i < ids.length; i += 400) await call('sc_alert_set', { p: { seen: ids.slice(i, i + 400), on: true } }); await done(Promise.resolve(), 'تمام.'); }, 'راجعتهم'); };
A.alV = id => { const [x, nm] = alFind(id), [, t] = AL[x.t], K = { cancel: 'إلغاء', disc: 'خصم', tax: 'شيل الضرايب', svc: 'شيل الخدمة' }, P = { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي', wallet: 'فودافون كاش' };
  if (x.ev[0].df) return modal(t, `<p>${esc(nm[x.who] || '')}، ${esc(bName(x.b))}، قفل ${fmtDT(x.at)}</p>` + tbl(['الطريقة', 'الفرق'], Object.entries(x.ev[0].df).filter(([, v]) => Math.abs(v) >= .01).map(([p, v]) => [P[p] || p, `<b class="${v < 0 ? 'neg' : 'pos'}">${v < 0 ? '−' : '+'}${money(Math.abs(v))}</b>`])));
  modal(t + (x.who ? '، ' + (nm[x.who] || '') : ''), tbl(['الأوردر', 'الوقت', 'الفرع', 'الفاتورة', ...(x.ev[0].k ? ['إيه اللي حصل', 'السبب المكتوب', 'وافق عليه'] : [])], x.ev.map(e => ['#' + e.no, fmtDT(e.at), esc(bName(e.b)), money(e.t), ...(e.k ? [K[e.k] + (e.k === 'disc' ? ' ' + money(e.disc) + ' ج' : ''), esc(e.why || ''), e.ap === x.who ? 'هو نفسه' : esc(nm[e.ap] || '')] : [])])), true); };
A.alR = () => { const [r] = alertsQ(addD(TODAY, 1 - F.alN), TODAY), c = (r && r.rules) || {}; form('امتى أنبّهك؟', [{ k: 'c', l: 'عدد الأوردرات الملغية من موظف في اليوم', t: 'num', v: c.c }, { k: 'd', l: 'عدد الفواتير اللي عليها خصم من موظف في اليوم', t: 'num', v: c.d }, { k: 'p', l: 'خصم على فاتورة واحدة من كام %', t: 'num', v: c.p }, { k: 's', l: 'عجز أو زيادة في الوردية من كام جنيه', t: 'num', v: c.s, hint: 'الأرقام دي بتظهر ليك إنت بس.' }], v => { if (!['c', 'd', 'p', 's'].every(k => +v[k] >= 1)) return Promise.resolve('كل رقم لازم يبقى 1 أو أكتر.'); return done(call('sc_alert_set', { p: { rules: { c: +v.c, d: +v.d, p: +v.p, s: +v.s } } }), 'الحدود اتحفظت.').then(() => {}); }); };

/* ---------- customer points ---------- */
const PT0 = { per: 10, val: .5, min: 50 };
V.points = () => {
  const r = ask('pts', 'sc_points', {}), w = is('owner'); if (!r) return head('نقاط العملاء') + loading('pts');
  const c = r.per ? r : { ...PT0, ...r }, back = r2(c.val / c.per * 100);
  return head('نقاط العملاء', w ? btn('ptS', r.per ? 'عدّل النظام' : 'اظبط النظام وشغّله', 'p') : '', r.on ? 'شغالة. الكاشير والكول سنتر بيستخدموها من زرار «استخدم النقاط» في الفاتورة.' : r.per ? 'موقوفة. محدش بيكسب ولا بيستخدم نقاط دلوقتي.' : 'لسه مشتغلتش.')
    + `<div class="kpis">${kpi('الحالة', r.on ? 'شغالة' : 'موقوفة', '', r.on ? '' : 'warn')}${kpi('عملاء معاهم نقاط', r.n)}${kpi('نقاط مع العملاء', egp(r.left), 'تساوي ' + egp(r.left * c.val) + ' ج')}${kpi('نقاط اتستخدمت', egp(r.used), 'خصم ' + egp(r.used * c.val) + ' ج تقريباً')}</div>
  <section class="card"><h2>${r.per ? 'القواعد دلوقتي' : 'اقتراح للبداية'}</h2><ul class="plain"><li>كل <b>${money(c.per)} ج</b> بيشتري بيهم العميل = نقطة. التوصيل مش محسوب.</li><li>النقطة بتساوي <b>${money(c.val)} ج</b> خصم، يعني بيرجعله <b>${back}%</b> من اللي دفعه.</li><li>يقدر يستخدمهم لما يوصلوا <b>${egp(c.min)}</b> نقطة، يعني ${money(c.min * c.val)} ج.</li></ul><p class="mut">مثال: عميل اشترى بـ 1,000 ج هياخد ${egp(Math.floor(1000 / c.per))} نقطة بـ ${money(Math.floor(1000 / c.per) * c.val)} ج.</p></section>
  <p class="note">النقاط بتتحسب على رقم الموبايل، فلازم الكاشير يكتبه في الفاتورة. بتتضاف لما الأوردر يتقفل، من يوم ما تشغّل النظام، ولو الأوردر اتلغى النقاط بترجع. ومش بتتجمع مع خصم تاني على نفس الفاتورة.</p>`;
};
A.ptS = () => { const r = ask('pts', 'sc_points', {}) || {}, c = { ...PT0, ...r }; form('نظام النقاط', [{ k: 'on', l: 'الحالة', t: 'select', o: [['1', 'شغالة'], ['', 'موقوفة']], v: r.per ? (r.on ? '1' : '') : '1' }, { k: 'per', l: 'كل كام جنيه بنقطة', t: 'num', v: c.per, half: 1 }, { k: 'val', l: 'النقطة بكام جنيه خصم', t: 'num', v: c.val, half: 1 }, { k: 'min', l: 'أقل عدد نقاط يتستخدم', t: 'num', v: c.min, hint: 'لو غيّرت «كل كام جنيه بنقطة»، النقاط القديمة بتفضل زي ما هي. لو غيّرت قيمة النقطة، النقاط اللي مع العملاء كلها بتتحسب بالقيمة الجديدة.' }], v => done(call('sc_points', { p: { on: v.on === '1', per: +v.per, val: +v.val, min: Math.round(+v.min) } }), v.on === '1' ? 'النقاط شغالة من دلوقتي.' : 'النقاط موقوفة.').then(() => {}), 'احفظ'); };

/* ---------- customers who stopped ordering ---------- */
V.lapsed = () => {
  flt('lpD', '30'); flt('lpB', ''); const k = 'lp' + F.lpD, a = ask(k, 'sc_lapsed', { p_days: +F.lpD }), pick = sel('lpD', [['14', 'بقاله أسبوعين'], ['30', 'بقاله شهر'], ['60', 'بقاله شهرين'], ['90', 'بقاله 3 شهور']], 'المدة') + brSel('lpB');
  if (!a) return head('عملاء بطّلوا يطلبوا', pick) + loading(k); const l = a.filter(c => !F.lpB || c.b === F.lpB);
  return head('عملاء بطّلوا يطلبوا', pick + (l.length ? btn('lpC', 'انسخ الأرقام', 'p') + (DEMO ? '' : btn('lpX', 'ملف Excel')) : ''), 'طلبوا مرتين أو أكتر قبل كده وبعدها وقفوا. ابعتلهم عرض يرجّعهم.') + `<div class="kpis">${kpi('عددهم', l.length === 500 ? '500 أو أكتر' : l.length)}${kpi('كانوا بيشتروا بـ', egp(l.reduce((t, c) => t + c.t, 0)) + ' ج', 'من أول ما بدأوا')}</div>
  <section class="card">${tbl(['العميل', 'الموبايل', 'آخر أوردر', 'أوردرات', 'اشترى بـ', 'نقاطه', 'آخر فرع', ''], l.map(c => [`<b>${esc(c.n)}</b>`, `<bdi dir="ltr">${esc(c.phone)}</bdi>`, `من ${daysAr(Math.floor((now() - c.last) / 864e5))}`, c.cnt, money(c.t), egp(c.pts), c.b ? esc(bName(c.b)) : '', btn('cust', 'أوردراته', 'sm', c.phone)]), 'مفيش حد بطّل يطلب في المدة دي.')}</section>`;
};
const lpList = () => (ask('lp' + F.lpD, 'sc_lapsed', { p_days: +F.lpD }) || []).filter(c => !F.lpB || c.b === F.lpB);
A.lpC = async () => { const t = lpList().map(c => c.phone).join('\n'); try { await navigator.clipboard.writeText(t); toast('الأرقام اتنسخت.'); } catch (e) { modal('الأرقام', `<p>انسخها من هنا:</p><textarea rows="10" dir="ltr" readonly>${esc(t)}</textarea>`); } };
A.lpX = () => csv('عملاء بطلوا يطلبوا ' + TODAY, [['الاسم', 'الموبايل', 'آخر أوردر', 'أوردرات', 'اشترى بـ', 'النقاط', 'آخر فرع'], ...lpList().map(c => [c.n, '20' + c.phone.slice(1), cairoDay(c.last), c.cnt, c.t, c.pts, c.b ? bName(c.b) : ''])]);

/* ---------- what to buy for tomorrow ---------- */
const roundUp = (q, u) => q <= .0005 ? 0 : /قطعة|علبة|عدد|كرتونة|شيكارة/.test(u) || q >= 5 ? Math.ceil(q - .001) : Math.ceil(q * 2 - .001) / 2;
function demandOf(r) {   // expected use per branch and ingredient: the same weekday's average, or the last two weeks when it is too new
  const dy = {}, us = {}; r.days.forEach(x => (dy[x.b] = dy[x.b] || {})[x.w] = x); r.use.forEach(x => ((us[x.b] = us[x.b] || {})[x.i] = us[x.b][x.i] || {})[x.w] = x);
  const n = b => Object.values(dy[b] || {}).reduce((s, x) => s + x.n, 0), n14 = b => Object.values(dy[b] || {}).reduce((s, x) => s + x.n14, 0);
  const est = (b, i, w) => { const d = (dy[b] || {})[w], u = (us[b] || {})[i] || {}; if (d && d.n >= 2) return (u[w] ? u[w].q : 0) / d.n; if (!d && n(b) >= 21) return 0; return n14(b) ? Object.values(u).reduce((s, x) => s + x.q14, 0) / n14(b) : 0; };
  const now = (b, i) => Object.values((us[b] || {})[i] || {}).reduce((s, x) => s + x.now, 0);
  return { n, est, now, items: b => Object.keys(us[b] || {}) };
}
function buyPlan(r) {
  const d = demandOf(r), days = Array.from({ length: +F.byD }, (_, i) => dow(addD(TODAY, i + 1))), ex = 1 + F.byS / 100, plan = {}, coming = {};
  R('sreq').filter(q => ['new', 'sent'].includes(q.st)).forEach(q => q.d.lines.forEach(x => { const o = (coming[q.branch] = coming[q.branch] || {}); o[x.i] = (o[x.i] || 0) + (q.st === 'sent' ? x.s : x.q); }));
  D.branches.filter(b => seesAllStock() || b.id === ME.branch).forEach(b => plan[b.id] = Object.fromEntries(d.items(b.id).filter(i => rec('item', i)).map(i => { const need = days.reduce((s, w) => s + d.est(b.id, i, w), 0) * ex, rest = Math.max(d.est(b.id, i, dow(TODAY)), d.now(b.id, i)), have = stOf(b.id, i).q, come = (coming[b.id] || {})[i] || 0; return [i, { need, rest, have, come, q: roundUp(need - (Math.max(0, have) - Math.min(rest, Math.max(0, have))) - come, unit(i)) }]; })));
  return { plan, d };
}
V.buy = () => {
  flt('byD', '1'); flt('byS', '10'); flt('byB', ''); const r = ask('buy', 'sc_demand', {}), big = seesAllStock(), t0 = dayN(addD(TODAY, 1)) + ' ' + fmtD(addD(TODAY, 1)), pick = sel('byD', [['1', 'لبكرة'], ['2', 'ليومين'], ['3', 'لـ 3 أيام']], 'المدة') + sel('byS', [['0', 'من غير زيادة'], ['10', 'زيادة 10% احتياطي'], ['20', 'زيادة 20% احتياطي'], ['30', 'زيادة 30% احتياطي']], 'الاحتياطي') + (big ? brSel('byB', 'كل الفروع') : '');
  if (!r) return head('اقتراح المشتريات', pick) + loading('buy');
  const { plan, d } = buyPlan(r), one = big ? F.byB : ME.branch, bs = Object.keys(plan), cost = is('owner', 'acc', 'store'), young = bs.filter(b => (!one || b === one) && d.n(b) < 14), auto = (rec('conf', 'auto') || { d: {} }).d.from; let body = '', kp = '', acts = '';
  const warn = [young.length ? `لسه مفيش مبيعات أسبوعين كاملين في ${young.map(b => esc(bName(b))).join('، ')}، فالأرقام هناك تقديرية ومش مضمونة.` : '', r.miss.length ? `${nAr(r.miss.length, 'صنف واحد بيتباع ومكوناته مش مكتوبة', 'صنفين بيتباعوا ومكوناتهم مش مكتوبة', 'أصناف بتتباع ومكوناتها مش مكتوبة', 'صنف بيتباع ومكوناته مش مكتوبة')}، فمش داخلين في الحساب. ${btn('byM', 'شوفهم', 'sm')}` : '', auto ? '' : 'خصم المبيعات من المخزن واقف، فالرصيد هنا ممكن يبقى أكبر من الحقيقي. شغّله من «الأرصدة».'].filter(Boolean);
  if (one) {
    const l = Object.entries(plan[one] || {}).sort((a, b) => (b[1].q > 0) - (a[1].q > 0) || iName(a[0]).localeCompare(iName(b[0]), 'ar')), o = l.filter(x => x[1].q > 0); kp = kpi('خامات محتاجة تتجاب', o.length); if (cost) kp += kpi('تكلفتها تقريباً', egp(o.reduce((s, [i, x]) => s + x.q * avgCost(i), 0)) + ' ج');
    if (ME.branch && o.length && !is('acc')) acts = btn('byReq', 'ابعتها طلب للمخزن الرئيسي', 'p');
    body = `<section class="card"><h2>${esc(bName(one))}</h2>${tbl(['الخامة', 'هات', 'متوقع يتصرف', 'الرصيد دلوقتي', 'هيتصرف منه النهارده', 'مطلوب وجاي في السكة'], l.map(([i, x]) => { const u = esc(unit(i)); return [`<b>${esc(iName(i))}</b>`, x.q ? `<b class="pos">${qtyF(x.q)}</b> ${u}` : '<span class="mut">كفاية</span>', qtyF(r2(x.need)) + ' ' + u, `<span class="${x.have < 0 ? 'neg' : ''}">${qtyF(x.have)}</span>`, qtyF(r2(x.rest)), x.come ? qtyF(x.come) : '']; }), 'لسه مفيش مبيعات لأصناف مكتوب مكوناتها.')}</section>`;
  } else {
    const ids = [...new Set(bs.flatMap(b => Object.keys(plan[b])))], wait = {}; R('sreq').filter(q => q.st === 'new').forEach(q => q.d.lines.forEach(x => wait[x.i] = (wait[x.i] || 0) + x.q));
    const lastSup = i => { const b = R('bill').filter(x => x.st === 'ok' && (x.d.lines || []).some(y => y.i === i)).sort((p, q) => q.day.localeCompare(p.day))[0]; return b ? (rec('sup', b.d.sup) || { d: {} }).d.n || '' : ''; };
    const l = ids.map(i => { const out = bs.reduce((s, b) => s + ((plan[b][i] || {}).q || 0), 0), have = Math.max(0, stOf('main', i).q), q = roundUp(out + (wait[i] || 0) + (+(rec('item', i).d.min) || 0) - have, unit(i)); return { i, out, wait: wait[i] || 0, have, q, v: q * avgCost(i), s: lastSup(i) }; }).sort((a, b) => b.v - a.v || b.out - a.out), o = l.filter(x => x.q > 0), sup = {}; o.forEach(x => sup[x.s || 'لسه ملوش مورد'] = (sup[x.s || 'لسه ملوش مورد'] || 0) + x.v);
    kp = kpi('خامات هتشتريها', o.length) + kpi('التكلفة تقريباً', egp(o.reduce((s, x) => s + x.v, 0)) + ' ج', 'بمتوسط سعر الشرا'); acts = DEMO || !o.length ? '' : btn('byX', 'ملف Excel');
    F._buy = [['الخامة', 'الوحدة', 'اشتري', 'التكلفة تقريباً', 'المورد', 'في الرئيسي', ...bs.map(bName)], ...l.map(x => [iName(x.i), unit(x.i), x.q, r2(x.v), x.s, x.have, ...bs.map(b => (plan[b][x.i] || {}).q || 0)])];
    body = `<section class="card"><h2>هتشتري إيه من الموردين</h2>${tbl(['الخامة', 'اشتري', 'التكلفة', 'آخر مورد', 'الفروع محتاجة', 'في المخزن الرئيسي'], l.map(x => [`<b>${esc(iName(x.i))}</b>`, x.q ? `<b class="pos">${qtyF(x.q)}</b> ${esc(unit(x.i))}` : '<span class="mut">كفاية</span>', x.q ? (avgCost(x.i) ? money(x.v) : '<span class="pill w">من غير سعر</span>') : '', esc(x.s), qtyF(x.out + x.wait), qtyF(x.have)]), 'لسه مفيش مبيعات لأصناف مكتوب مكوناتها.')}${Object.keys(sup).length > 1 ? `<p class="mut">${Object.entries(sup).sort((a, b) => b[1] - a[1]).map(([n, v]) => esc(n) + ' ' + egp(v) + ' ج').join('، ')}</p>` : ''}</section>
    <section class="card"><h2>نصيب كل فرع</h2>${tbl(['الخامة', ...bs.map(b => esc(bName(b)))], l.filter(x => x.out > 0).map(x => [`<b>${esc(iName(x.i))}</b> <small>${esc(unit(x.i))}</small>`, ...bs.map(b => { const q = (plan[b][x.i] || {}).q; return q ? qtyF(q) : ''; })]), 'الفروع عندها كفاية.')}</section>`;
  }
  return head('اقتراح المشتريات', pick + acts, F.byD === '1' ? 'عشان ' + t0 : `من ${t0} لحد ${dayN(addD(TODAY, +F.byD))}`) + warn.map(w => `<p class="note">${w}</p>`).join('') + `<div class="kpis">${kp}</div>` + body + `<p class="note">الحساب: متوسط نفس اليوم من آخر 4 أسابيع في كل فرع × مكونات الأصناف، ناقص اللي هيفضل من الرصيد بعد النهارده${one ? '' : '، مع الحفاظ على الحد الأدنى في المخزن الرئيسي'}. ده اقتراح، وراجعه لو عندك حجز كبير أو مناسبة.</p>`;
};
A.byM = () => { const r = ask('buy', 'sc_demand', {}); modal('أصناف محتاجة تكتب مكوناتها', tbl(['الصنف', 'اتباع في آخر 4 أسابيع'], r.miss.map(x => [esc(x.n) + (x.l ? ' ' + esc(x.l) : ''), qtyF(x.q)])) + (is('owner', 'acc', 'store', 'chef') ? '<button class="btn p" data-x data-go="recipes">اكتب المكونات</button>' : '')); };
A.byX = () => csv('مشتريات ' + addD(TODAY, 1), F._buy);
A.byReq = () => { const { plan } = buyPlan(ask('buy', 'sc_demand', {})); linesForm('طلب من المخزن الرئيسي لفرع ' + bName(ME.branch), [{ k: 'q', l: 'الكمية' }], Object.entries(plan[ME.branch]).filter(x => x[1].q > 0).map(([i, x]) => ({ i, q: x.q })), [{ k: 'why', l: 'ملاحظة', opt: 1 }], (v, x) => stockDo({ t: 'req', loc: ME.branch, why: v.why, lines: x }, 'الطلب اتبعت للمخزن.').then(() => {}), 'ابعت الطلب'); };
boot();
