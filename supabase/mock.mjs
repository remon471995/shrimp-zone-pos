// Local stand-in for Supabase's /rest/v1/rpc endpoint, backed by PGlite, for testing the online build.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import http from 'node:http';
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema extensions;`);
await db.exec(fs.readFileSync('schema.sql', 'utf8'));
await db.exec(fs.readFileSync('seed.sql', 'utf8'));
for (const f of ['010_company', '014_company_username', '015_drop_company_code_login', '016_alerts_points_buying', '017_calc_exempt_bills']) await db.exec(fs.readFileSync(f + '.sql', 'utf8'));
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
let q = Promise.resolve();
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = '';
  req.on('data', d => body += d);
  req.on('end', () => {
    q = q.then(async () => {
      const u = new URL(req.url, 'http://x'), fn = u.pathname.split('/rpc/')[1];
      const args = req.method === 'GET' ? Object.fromEntries([...u.searchParams].filter(([k]) => k !== 'apikey')) : JSON.parse(body || '{}');
      const keys = Object.keys(args).filter(k => args[k] !== undefined);
      const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
      const vals = keys.map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]);
      try {
        await db.exec('set role anon');
        if (req.method === 'GET') {
          // like PostgREST: a function returning bytea sends raw bytes with the headers it set
          await db.exec('begin');
          try {
            const r = await db.query(sql, vals); const h = (await db.query("select current_setting('response.headers', true) as h")).rows[0].h;
            await db.exec('commit');
            const v = r.rows[0].r, hs = {}; (h ? JSON.parse(h) : []).forEach(o => Object.assign(hs, o));
            if (v instanceof Uint8Array) { res.writeHead(200, { ...cors, ...hs }); res.end(Buffer.from(v)); }
            else { res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(v)); }
          } catch (e) { await db.exec('rollback'); throw e; }
          return;
        }
        const r = await db.query(sql, vals);
        res.writeHead(r.rows[0].r && r.rows[0].r.message ? 400 : 200, { ...cors, 'Content-Type': 'application/json' });
        res.end(JSON.stringify(r.rows[0].r));
      } catch (e) {
        res.writeHead(400, { ...cors, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: e.message, details: e.detail || null }));
      } finally { await db.exec('reset role'); }
    });
  });
}).listen(8787, () => console.log('mock on 8787'));
