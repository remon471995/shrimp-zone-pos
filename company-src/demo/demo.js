/* The trial copy: the real SQL of the system runs inside this page on an in-memory Postgres (PGlite). Nothing leaves the page and it resets when closed. */
window.SC_DEMO = (() => {
  const txt = id => document.getElementById(id).textContent, G = window.PGL;
  const un = async id => { const s = atob(txt(id).trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); document.getElementById(id).remove(); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
  let db, q = Promise.resolve(), BP = {};
  const P = [['1', 'المدير العام', 'كل حاجة: مبيعات، موظفين، مخزن، حسابات'], ['101', 'سلمى', 'الموارد البشرية'], ['102', 'هاني', 'الحسابات'], ['103', 'عم سيد', 'المخزن الرئيسي'], ['110', 'نورهان', 'مديرة فرع شيراتون'], ['104', 'شيف طارق', 'الشيف العام'], ['112', 'شيف باسم', 'شيف فرع شيراتون'], ['111', 'عم رجب', 'عامل نظافة'], ['113', 'عصام', 'ستيوارد'], ['114', 'مينا', 'ويتر']];
  const ready = (async () => {
    try {
      const [w, d, i] = await Promise.all([un('pg-wasm'), un('pg-data'), un('pg-init')]);
      db = new G.PGlite({ pgliteWasmModule: await WebAssembly.compile(w), initdbWasmModule: await WebAssembly.compile(i), fsBundle: new Blob([d]) });
      await db.waitReady;
      await db.exec(`create role anon nologin; create role authenticated nologin; create schema extensions;
        create function extensions.gen_salt(text, int) returns text language sql as $$ select 'demo' $$;
        create function extensions.crypt(p text, s text) returns text language sql immutable as $$ select 'demo:' || md5(p) $$;`);
      await db.exec(JSON.parse(txt('sql-base'))); await db.exec(JSON.parse(txt('sql-co')));
      await db.query(`insert into public.sc_emp (id, code, login, name, role, pin_hash, data) values ('own-u1', 1, 'emp1', 'المدير العام', 'owner', extensions.crypt($1, 'demo'), '{"job":"المدير العام"}')`, [SEED_PIN]);
      await seedDemo(db, JSON.parse(txt('menu')));
      const r = await db.query(`select data from public.sz_docs where key = 'branches'`); r.rows[0].data.forEach(b => BP[b.id] = b);
    } catch (e) { console.error(e); document.getElementById('app').innerHTML = '<p class="empty" style="padding:30px;text-align:center">نسخة التجربة مشتغلتش على المتصفح ده. جرّب تفتحها من كروم أو سفاري محدّث.</p>'; throw e; }
  })();
  const rpc = (fn, args) => { const run = q.then(async () => {
    const k = Object.keys(args || {}).filter(x => args[x] !== undefined), v = k.map(x => typeof args[x] === 'object' && args[x] !== null ? JSON.stringify(args[x]) : args[x]);
    await db.exec('set role anon'); try { return (await db.query(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as r`, v)).rows[0].r; }
    catch (e) { const x = new Error(e.message); x.code = e.message; x.detail = e.detail; throw x; } finally { await db.exec('reset role'); }
  }); q = run.catch(() => {}); return run; };
  document.addEventListener('click', async e => { const b = e.target.closest('[data-as]'); if (!b) return; e.preventDefault(); b.disabled = true; b.querySelector('span').textContent = 'بيفتح...'; const m = await signIn('emp' + b.dataset.as, SEED_PIN); if (m) toast(m); });
  document.addEventListener('change', async e => { if (e.target.id === 'as') { const c = e.target.value; e.target.blur(); const m = await signIn('emp' + c, SEED_PIN); if (m) toast(m); scrollTo(0, 0); } });
  return {
    rpc, ready,
    bar: () => `<div class="demo"><span>نسخة تجربة، كل الأسماء والأرقام فيها وهمية</span><label for="as">افتح بحساب</label><select id="as">${P.map(([c, n, t]) => `<option value="${c}" ${+c === ME.code ? 'selected' : ''}>${n}، ${t.split(':')[0]}</option>`).join('')}${P.some(p => +p[0] === ME.code) ? '' : `<option selected>${esc(ME.n)}</option>`}</select></div>`,
    login: () => `<p class="mut">نسخة تجربة ببيانات وهمية. اختار أي حد وشوف السيستم بعينه، وجرّب أي حاجة: كله بيرجع زي ما كان لما تقفل الصفحة.</p><div class="ppl">${P.map(([c, n, t]) => `<button type="button" data-as="${c}"><b>${n}</b><span>${t}</span></button>`).join('')}</div>`,
    pos: b => { const x = BP[b]; return x ? { latitude: x.lat + .0002, longitude: x.lng, accuracy: 12 } : {}; },
  };
})();
