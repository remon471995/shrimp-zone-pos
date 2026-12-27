// username login of the branches system and its lock: node login.test.mjs (fake staff only)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
const db = new PGlite({ extensions: { pgcrypto } }), S = f => fs.readFileSync(f, 'utf8');
await db.exec(`create role anon nologin; create role authenticated nologin; create schema extensions;`);
let n = 0, bad = 0; const ok = (t, c, x) => { n++; if (!c) { bad++; console.log('FAIL', t, JSON.stringify(x)); } };
// start from the state before update 12, with staff who only have a PIN
await db.exec(S('schema.sql').split('-- update 12:')[0]);
const add = (id, name, role, branch, pin) => db.query(`insert into sz_staff (id, name, role, branch, pin_hash) values ($1,$2,$3,$4,extensions.crypt($5,extensions.gen_salt('bf',4)))`, [id, name, role, branch, pin]);
await add('a1', 'A', 'admin', null, '111111'); await add('s1', 'S', 'sup', null, '222222'); await add('o1', 'O1', 'call', null, '333333'); await add('o2', 'O2', 'call', null, '444444');
await add('c1', 'C', 'cash', 'nasr', '555555'); await add('c2', 'C2', 'cash', 'nasr', '666666'); await add('k1', 'K', 'kitch', 'nasr', '777777');
await db.exec(`insert into sz_sessions (token, staff_id) values ('11111111-1111-1111-1111-111111111111', 'c1')`);
await db.exec(S('012_username_login.sql')); await db.exec(S('012_username_login.sql'));
const names = async () => Object.fromEntries((await db.query(`select id, login from sz_staff`)).rows.map(r => [r.id, r.login]));
ok('first usernames', JSON.stringify(await names()) === JSON.stringify({ a1: 'admin', s1: 'sup', o1: 'call1', o2: 'call2', c1: 'nasr', c2: 'nasr2', k1: 'kitchen-nasr' }), await names());
// one request the way PostgREST does it: own transaction, headers in, status out
const req = async (ip, sql, args = []) => {
  await db.exec('begin');
  try {
    await db.query(`select set_config('request.headers', $1, true)`, [ip ? JSON.stringify({ 'cf-connecting-ip': ip, 'x-forwarded-for': 'fake' }) : '']);
    await db.exec('set local role anon');
    const r = (await db.query(`select public.${sql} as r`, args)).rows[0].r, st = (await db.query(`select current_setting('response.status', true) s`)).rows[0].s;
    await db.exec('commit'); return { status: +(st || 200), body: r };
  } catch (e) { await db.exec('rollback'); return { status: 400, body: { message: e.message } }; }
};
const login = (ip, u, p) => req(ip, 'sz_signin($1,$2)', [u, p]), B = '1.1.1.1';
ok('old page still works until it is replaced', (await req(B, 'sz_login($1)', ['555555'])).status === 200);
await db.exec(S('013_drop_pin_login.sql')); ok('PIN alone is gone', /does not exist/.test((await req(B, 'sz_login($1)', ['555555'])).body.message));
ok('open screens stay open', (await req(B, 'sz_pull($1,0)', ['11111111-1111-1111-1111-111111111111'])).status === 200);
let r = await login(B, ' Nasr ', '555555'); ok('login, any case', r.status === 200 && r.body.me.id === 'c1' && r.body.me.login === 'nasr', r); const T = r.body.token, T2 = (await login(B, 'nasr2', '666666')).body.token;
ok('someone else\'s password', (await login(B, 'nasr', '666666')).body.message === 'bad_pin');
ok('unknown username looks the same', JSON.stringify(await login(B, 'nobody', '555555')) === JSON.stringify(await login(B, 'nasr', '000000')));
ok('empty', (await login(B, null, null)).body.message === 'bad_pin');
ok('right password clears the count', (await login(B, 'nasr', '555555')).status === 200 && (await db.query(`select count(*)::int c from sz_login_fail where who = 'u:nasr'`)).rows[0].c === 0);
for (let i = 0; i < 10; i++) { r = await login(B, 'nasr', '000000'); ok('wrong', r.status === 400 && r.body.message === 'bad_pin', r); }
ok('that employee is locked', (await login(B, 'nasr', '555555')).body.message === 'too_many');
ok('a colleague on the same network is not', (await login(B, 'nasr2', '666666')).status === 200);
ok('nor the same employee elsewhere', (await login('2.2.2.2', 'nasr', '555555')).status === 200);
for (let i = 0; i < 10; i++) r = await req(B, 'sz_check_sup($1,$2)', [T, '000000']); ok('wrong approval is null', r.status === 200 && r.body === null, r);
ok('approval locked for that screen', (await req(B, 'sz_check_sup($1,$2)', [T, '222222'])).body.message === 'too_many');
ok('approval works for a colleague', (await req(B, 'sz_check_sup($1,$2)', [T2, '222222'])).body.role === 'sup');
ok('approval guesses do not lock login', (await login(B, 'nasr2', '666666')).status === 200);
await db.exec(`update sz_login_fail set at = at - interval '11 minutes'`); ok('opens after 10 minutes', (await login(B, 'nasr', '555555')).status === 200);
await db.exec(`insert into sz_login_fail (src, who) select 'x' || g, 'u:admin' from generate_series(1, 50) g`); ok('many addresses on one username', (await login(B, 'admin', '111111')).body.message === 'too_many'); ok('others go on', (await login(B, 'nasr', '555555')).status === 200);
ok('no address header', (await login('', 'nasr', '1')).body.message === 'bad_pin');
await db.exec(`update sz_staff set off = true where id = 'c2'`); ok('stopped employee', (await login(B, 'nasr2', '666666')).body.message === 'bad_pin');
ok('helpers not callable', /permission denied/.test((await req(B, `sz_locked_for('u:x')`)).body.message) && /permission denied/.test((await req(B, 'sz_src()')).body.message));
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
