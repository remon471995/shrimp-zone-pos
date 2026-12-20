// Local stand-in for Supabase's /rest/v1/rpc endpoint, backed by PGlite, for testing the online build.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import http from 'node:http';
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema extensions;`);
await db.exec(fs.readFileSync('schema.sql', 'utf8'));
await db.exec(fs.readFileSync('seed.sql', 'utf8'));
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
let q = Promise.resolve();
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = '';
  req.on('data', d => body += d);
  req.on('end', () => {
    q = q.then(async () => {
      const fn = req.url.split('/rpc/')[1];
      const args = JSON.parse(body || '{}');
      const keys = Object.keys(args).filter(k => args[k] !== undefined);
      const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
      const vals = keys.map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]);
      try {
        await db.exec('set role anon');
        const r = await db.query(sql, vals);
        res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
        res.end(JSON.stringify(r.rows[0].r));
      } catch (e) {
        res.writeHead(400, { ...cors, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: e.message, details: e.detail || null }));
      } finally { await db.exec('reset role'); }
    });
  });
}).listen(8787, () => console.log('mock on 8787'));
