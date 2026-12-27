// wrong-PIN limit of the branches system: node login.test.mjs (fake staff only)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema extensions;`);
await db.exec(fs.readFileSync('schema.sql', 'utf8')); await db.exec(fs.readFileSync('011_login_limit.sql', 'utf8'));
await db.exec(`insert into sz_staff (id, name, role, branch, pin_hash) values ('a1','A','admin',null,extensions.crypt('111111',extensions.gen_salt('bf',4))), ('c1','C','cash','nasr',extensions.crypt('222222',extensions.gen_salt('bf',4)));`);
let n = 0, bad = 0; const ok = (t, c, x) => { n++; if (!c) { bad++; console.log('FAIL', t, JSON.stringify(x)); } };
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
const login = (ip, pin) => req(ip, 'sz_login($1)', [pin]);
let r = await login('1.1.1.1', '111111'); ok('login works', r.status === 200 && r.body.token && r.body.me.role === 'admin', r); const T = r.body.token;
for (let i = 0; i < 9; i++) { r = await login('1.1.1.1', '999999'); ok('wrong pin', r.status === 400 && r.body.message === 'bad_pin', r); }
ok('still open after 9', (await login('1.1.1.1', '222222')).status === 200); await login('1.1.1.1', '999999');
r = await login('1.1.1.1', '111111'); ok('closed after 10, right pin too', r.body.message === 'too_many', r);
ok('another address not affected', (await login('2.2.2.2', '111111')).status === 200);
r = await req('1.1.1.1', 'sz_check_sup($1,$2)', [T, '111111']); ok('approval closed too', r.body.message === 'too_many', r);
r = await req('3.3.3.3', 'sz_check_sup($1,$2)', [T, '111111']); ok('approval works', r.body && r.body.role === 'admin', r);
for (let i = 0; i < 10; i++) r = await req('3.3.3.3', 'sz_check_sup($1,$2)', [T, '222222']); ok('wrong approval is null', r.status === 200 && r.body === null, r);
ok('approval guesses count', (await login('3.3.3.3', '111111')).body.message === 'too_many');
await db.exec(`update sz_login_fail set at = at - interval '11 minutes'`); ok('opens again after 10 minutes', (await login('1.1.1.1', '111111')).status === 200);
r = await login('', '999999'); ok('no address header: refused, no crash', r.body.message === 'bad_pin', r);
await db.exec(`insert into sz_login_fail (src) select 'x' || g from generate_series(1, 100) g`); ok('flood from many addresses', (await login('9.9.9.9', '111111')).body.message === 'too_many');
ok('helpers not callable', /permission denied/.test((await req('5.5.5.5', 'sz_src()')).body.message) && /permission denied/.test((await req('5.5.5.5', 'sz_locked()')).body.message));
ok('addresses are stored hashed', (await db.query(`select count(*)::int c from sz_login_fail where src like '%.%'`)).rows[0].c === 0);
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
