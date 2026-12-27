-- Shrimp Zone update 10: the company system (all employees): attendance, schedules, leaves, payroll, stock, accounts, gate, tasks.
-- Everything here is new and prefixed sc_. It reads sz_orders, sz_shifts and sz_docs (sales, branches, menu) and never writes to them,
-- so the call center and branches system keeps working exactly as it is.
-- As with sz_, browsers never touch tables: RLS is on with no policies and all access goes through the functions below.
create sequence if not exists public.sc_rev;

create table if not exists public.sc_emp (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{2,40}$'),
  code int not null unique check (code between 1 and 999999),
  name text not null,
  role text not null check (role in ('owner','hr','acc','bm','store','chef','sec','emp')),
  branch text,
  pin_hash text not null,
  off boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  rev bigint not null default nextval('public.sc_rev'),
  updated_at timestamptz not null default now()
);
create table if not exists public.sc_sessions (
  token uuid primary key default gen_random_uuid(),
  emp_id text not null references public.sc_emp(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create table if not exists public.sc_login_fail (code int, at timestamptz not null default now());
-- one table for the simple records; who reads and writes each kind is decided in sc_can_read and sc_save
create table if not exists public.sc_rec (
  kind text not null,
  id text not null check (id ~ '^[A-Za-z0-9:_-]{2,120}$'),
  branch text, emp text, day date, status text,
  data jsonb not null default '{}'::jsonb,
  who text, del boolean not null default false,
  created_at timestamptz not null default now(),
  rev bigint not null default nextval('public.sc_rev'),
  primary key (kind, id)
);
create index if not exists sc_rec_rev on public.sc_rec (rev);
create index if not exists sc_rec_day on public.sc_rec (kind, day);
create table if not exists public.sc_stock (
  loc text not null, item text not null, qty numeric(14,3) not null default 0, avg numeric(14,4) not null default 0,
  rev bigint not null default nextval('public.sc_rev'), primary key (loc, item)
);
create table if not exists public.sc_move (
  id bigint generated always as identity primary key, at timestamptz not null default now(), day date not null,
  loc text not null, item text not null, qty numeric(14,3) not null, cost numeric(14,4) not null default 0,
  type text not null, ref text, note text, who text
);
create index if not exists sc_move_day on public.sc_move (day, loc);
create table if not exists public.sc_audit (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  who text, act text not null, ref text, before jsonb, after jsonb
);
do $$ declare t text; begin
  foreach t in array array['sc_emp','sc_sessions','sc_login_fail','sc_rec','sc_stock','sc_move','sc_audit'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- helpers ----------
create or replace function public.sc_today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Africa/Cairo')::date $$;

create or replace function public.sc_me(p_token uuid) returns public.sc_emp
language plpgsql security definer set search_path = '' as $$
declare e public.sc_emp;
begin
  select x.* into e from public.sc_sessions s join public.sc_emp x on x.id = s.emp_id
   where s.token = p_token and not x.off and s.last_seen > now() - case when x.role = 'emp' then interval '30 days' else interval '7 days' end;
  if e.id is null then raise exception 'no_session' using errcode = '28000'; end if;
  update public.sc_sessions set last_seen = now() where token = p_token and last_seen < now() - interval '5 minutes';
  return e;
end $$;

create or replace function public.sc_note(p_by text, p_act text, p_ref text, p_before jsonb, p_after jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.sc_audit (who, act, ref, before, after) values (p_by, p_act, p_ref, p_before, p_after)
$$;

-- what one employee may see of another
create or replace function public.sc_emp_json(e public.sc_emp, me public.sc_emp) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'code', e.code, 'n', e.name, 'role', e.role, 'branch', e.branch, 'off', e.off, 'job', e.data->>'job')
    || case
      when me.role in ('owner','hr') or me.id = e.id then jsonb_build_object('d', e.data)
      when me.role = 'acc' then jsonb_build_object('d', jsonb_build_object('phone', e.data->'phone', 'sal', e.data->'sal', 'ins', e.data->'ins', 'hire', e.data->'hire', 'left', e.data->'left', 'shift', e.data->'shift', 'offd', e.data->'offd'))
      when me.role = 'bm' and e.branch = me.branch then jsonb_build_object('d', jsonb_build_object('phone', e.data->'phone', 'hire', e.data->'hire', 'left', e.data->'left', 'shift', e.data->'shift', 'offd', e.data->'offd'))
      else '{}'::jsonb end
$$;

create or replace function public.sc_can_read(me public.sc_emp, r public.sc_rec) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare eb text;
begin
  if me.role = 'owner' then return true; end if;
  case r.kind
    when 'shift', 'holi', 'conf' then return true;
    when 'ann' then return r.branch is null or r.branch = me.branch or me.role = 'hr' or r.who = me.id;
    when 'sched', 'punch', 'leave', 'adj', 'adv' then
      if r.emp = me.id or me.role = 'hr' then return true; end if;
      if me.role = 'acc' then return true; end if;   -- accounts check the payroll
      if me.role = 'bm' and r.kind <> 'adv' and me.branch is not null then
        select e.branch into eb from public.sc_emp e where e.id = r.emp;
        return eb = me.branch;
      end if;
      return false;
    when 'slip' then return r.emp = me.id or me.role in ('hr','acc');
    when 'task' then return r.who = me.id or r.emp = me.id or (me.role = 'bm' and r.branch = me.branch)
      or (r.emp is null and (r.branch is null or r.branch = me.branch) and (r.data->>'role' is null or r.data->>'role' = me.role));
    when 'gate' then return me.role = 'hr' or (me.role in ('sec','bm') and r.branch is not distinct from me.branch);
    when 'ask' then return r.emp = me.id or (me.role = 'hr' and r.data->>'to' = 'hr') or (me.role = 'bm' and r.data->>'to' = 'bm' and r.branch = me.branch);
    when 'cash' then return me.role = 'acc' or (me.role = 'bm' and r.who = me.id);
    when 'sup', 'bill' then return me.role in ('acc','store');
    when 'item', 'recipe' then return me.role in ('acc','store','chef','bm');
    when 'cnt', 'wday' then return me.role = 'acc' or (me.role = 'store' and me.branch is null) or (me.role in ('store','chef','bm') and r.branch = me.branch);
    when 'sreq' then return me.role = 'acc' or (me.role = 'store' and me.branch is null) or (me.role in ('store','chef','bm') and r.branch = me.branch);
    else return false;
  end case;
end $$;

create or replace function public.sc_rec_json(r public.sc_rec) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('k', r.kind, 'id', r.id, 'branch', r.branch, 'emp', r.emp, 'day', r.day, 'st', r.status, 'by', r.who,
    'at', floor(extract(epoch from r.created_at) * 1000), 'del', r.del, 'd', case when r.del then '{}'::jsonb else r.data end)
$$;

-- ---------- login: employee code + PIN ----------
-- failures come back as {err}, not as an exception: an exception would roll the failure count back
create or replace function public.sc_login(p_code int, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.sc_emp; t uuid;
begin
  if (select count(*) from public.sc_login_fail f where f.code = p_code and f.at > now() - interval '10 minutes') >= 6
     or (select count(*) from public.sc_login_fail f where f.at > now() - interval '1 minute') >= 60 then return jsonb_build_object('err', 'too_many'); end if;
  select * into e from public.sc_emp x where x.code = p_code and not x.off;
  if e.id is null or p_pin is null or p_pin !~ '^[0-9]{4,8}$' or e.pin_hash <> extensions.crypt(p_pin, e.pin_hash) then
    insert into public.sc_login_fail (code) values (p_code);
    delete from public.sc_login_fail where at < now() - interval '1 hour';
    return jsonb_build_object('err', 'bad_pin');
  end if;
  delete from public.sc_login_fail where code = p_code;
  insert into public.sc_sessions (emp_id) values (e.id) returning token into t;
  delete from public.sc_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t);
end $$;
create or replace function public.sc_logout(p_token uuid) returns void
language sql security definer set search_path = '' as $$ delete from public.sc_sessions where token = p_token $$;
create or replace function public.sc_pin(p_token uuid, p_old text, p_new text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token);
begin
  if (select count(*) from public.sc_login_fail f where f.code = me.code and f.at > now() - interval '10 minutes') >= 6 then return jsonb_build_object('err', 'too_many'); end if;
  if me.pin_hash <> extensions.crypt(coalesce(p_old, ''), me.pin_hash) then insert into public.sc_login_fail (code) values (me.code); return jsonb_build_object('err', 'bad_pin'); end if;
  if coalesce(p_new, '') !~ '^[0-9]{4,8}$' then return jsonb_build_object('err', 'bad_new'); end if;
  update public.sc_emp set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 8)) where id = me.id;
  delete from public.sc_sessions where emp_id = me.id and token <> p_token;
  perform public.sc_note(me.id, 'pin', me.id, null, null);
  return jsonb_build_object('ok', true);
end $$;

-- ---------- read what changed since a revision ----------
create or replace function public.sc_pull(p_token uuid, p_since bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); since bigint := coalesce(p_since, 0); today date := public.sc_today();
begin
  return jsonb_build_object(
    'rev', (select last_value from public.sc_rev), 'me', me.id, 'today', today, 'now', floor(extract(epoch from now()) * 1000),
    'branches', (select coalesce(jsonb_agg(jsonb_build_object('id', b->'id', 'n', b->'n', 'geo', jsonb_typeof(b->'lat') is not distinct from 'number')), '[]'::jsonb)
                   from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'branches'), '[]'::jsonb)) b),
    'menu', case when since = 0 and me.role in ('owner','store','acc','chef','bm') then (select coalesce(jsonb_agg(jsonb_build_object('n', c->'n', 'vl', c->'vl', 'items',
                   (select coalesce(jsonb_agg(jsonb_build_object('id', i->'id', 'n', i->'n', 'p', i->'p')), '[]'::jsonb) from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) i))), '[]'::jsonb)
                   from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'menu')->'cats', '[]'::jsonb)) c) end,
    'vat', (select case when coalesce((d.data->>'vatIncluded')::boolean, false) then d.data->'vat' else '0'::jsonb end from public.sz_docs d where d.key = 'settings'),
    'emps', coalesce((select jsonb_agg(public.sc_emp_json(e, me)) from public.sc_emp e where e.rev > since), '[]'::jsonb),
    'recs', coalesce((with ch as materialized (
        select r as x from public.sc_rec r where r.rev > since and (since > 0 or not r.del)
           and (since > 0 or r.day is null or r.kind in ('cash','bill','adv') or r.day > today - case when r.kind in ('sched','punch','gate','task') then 100 else 400 end))
      select jsonb_agg(case when me.role in ('bm','chef') then public.sc_rec_json(ch.x) #- '{d,cost}' else public.sc_rec_json(ch.x) end order by (ch.x).created_at) from ch where public.sc_can_read(me, ch.x)), '[]'::jsonb),
    'stock', case when me.role in ('owner','acc','store','chef','bm') then coalesce((select jsonb_agg(jsonb_build_object('l', s.loc, 'i', s.item, 'q', s.qty, 'c', case when me.role in ('owner','acc','store') then s.avg end))
        from public.sc_stock s where s.rev > since and (me.role in ('owner','acc') or (me.role = 'store' and me.branch is null) or s.loc = me.branch)), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- ---------- employees (HR and owner) ----------
create or replace function public.sc_emp_save(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); cur public.sc_emp; nid text := p->>'id'; ncode int; r public.sc_emp;
begin
  if me.role not in ('owner','hr') then raise exception 'forbidden'; end if;
  select * into cur from public.sc_emp where id = nid for update;
  -- HR runs the staff files but cannot touch management, HR or accounts users (their own included)
  if me.role = 'hr' and (p->>'role' in ('owner','hr','acc') or cur.role in ('owner','hr','acc')) then raise exception 'forbidden'; end if;
  if cur.id = me.id and (p->>'role' is distinct from 'owner' or coalesce((p->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
  if char_length(btrim(coalesce(p->>'n', ''))) < 2 then raise exception 'bad_name'; end if;
  if p->>'role' = 'bm' and nullif(p->>'branch', '') is null then raise exception 'need_branch'; end if;
  if (p->>'pin' is not null or cur.id is null) and coalesce(p->>'pin', '') !~ '^[0-9]{4,8}$' then raise exception 'bad_new'; end if;
  if cur.id is null then
    ncode := coalesce((p->>'code')::int, (select greatest(100, max(code)) + 1 from public.sc_emp));
    if exists (select 1 from public.sc_emp where code = ncode) then raise exception 'code_taken'; end if;
    insert into public.sc_emp (id, code, name, role, branch, off, data, pin_hash)
    values (nid, ncode, btrim(p->>'n'), p->>'role', nullif(p->>'branch', ''), false, coalesce(p->'d', '{}'::jsonb), extensions.crypt(p->>'pin', extensions.gen_salt('bf', 8))) returning * into r;
  else
    update public.sc_emp set name = btrim(p->>'n'), role = p->>'role', branch = nullif(p->>'branch', ''), off = coalesce((p->>'off')::boolean, false), data = coalesce(p->'d', data),
      pin_hash = case when p->>'pin' is not null then extensions.crypt(p->>'pin', extensions.gen_salt('bf', 8)) else pin_hash end,
      rev = nextval('public.sc_rev'), updated_at = now() where id = nid returning * into r;
    if r.off or p->>'pin' is not null then delete from public.sc_sessions where emp_id = nid and token <> p_token; end if;
  end if;
  perform public.sc_note(me.id, case when cur.id is null then 'emp_new' else 'emp_edit' end, nid, case when cur.id is not null then to_jsonb(cur) - 'pin_hash' end, to_jsonb(r) - 'pin_hash');
  return jsonb_build_object('id', r.id, 'code', r.code);
end $$;

-- ---------- simple records ----------
create or replace function public.sc_put(me public.sc_emp, p_act text, r public.sc_rec) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b jsonb;
begin
  select to_jsonb(x) into b from public.sc_rec x where x.kind = r.kind and x.id = r.id;
  insert into public.sc_rec as x (kind, id, branch, emp, day, status, data, who, del) values (r.kind, r.id, r.branch, r.emp, r.day, r.status, coalesce(r.data, '{}'::jsonb), coalesce(r.who, me.id), coalesce(r.del, false))
    on conflict (kind, id) do update set branch = excluded.branch, emp = excluded.emp, day = excluded.day, status = excluded.status, data = excluded.data, del = excluded.del, rev = nextval('public.sc_rev');
  perform public.sc_note(me.id, p_act, r.kind || '/' || r.id, b, to_jsonb(r));
  return jsonb_build_object('id', r.id);
end $$;

create or replace function public.sc_save(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sc_emp := public.sc_me(p_token); k text := p->>'k'; cur public.sc_rec; r public.sc_rec; t public.sc_emp;
  boss boolean := me.role in ('owner','hr'); d jsonb := coalesce(p->'d', '{}'::jsonb); amt numeric;
begin
  if jsonb_typeof(d) <> 'object' or length(d::text) > 20000 then raise exception 'bad_data'; end if;
  select * into cur from public.sc_rec where kind = k and id = p->>'id' for update;
  if cur.id is not null and public.sc_can_read(me, cur) is not true then raise exception 'forbidden'; end if;
  r.kind := k; r.id := p->>'id'; r.branch := nullif(p->>'branch', ''); r.emp := nullif(p->>'emp', ''); r.day := nullif(p->>'day', '')::date;
  r.status := nullif(p->>'st', ''); r.data := d; r.who := cur.who; r.del := coalesce((p->>'del')::boolean, false);
  if r.emp is not null then select * into t from public.sc_emp where id = r.emp; if t.id is null then raise exception 'bad_emp'; end if; end if;

  case k
    when 'shift', 'holi', 'conf' then
      if not boss then raise exception 'forbidden'; end if;
    when 'ann' then
      if not boss and me.role <> 'bm' then raise exception 'forbidden'; end if;
      if me.role = 'bm' then r.branch := me.branch; if cur.id is not null and cur.who is distinct from me.id then raise exception 'forbidden'; end if; end if;
      r.day := coalesce(cur.day, public.sc_today());
    when 'sched' then
      if t.id is null or r.day is null then raise exception 'bad_data'; end if;
      if not boss and not (me.role = 'bm' and t.branch is not distinct from me.branch) then raise exception 'forbidden'; end if;
      r.id := t.id || ':' || r.day; r.branch := t.branch;
    when 'punch' then   -- written by hand; the employee's own punch goes through sc_punch
      if not boss or (r.emp = me.id and me.role <> 'owner') then raise exception 'forbidden'; end if;
      if cur.id is not null and not r.del then raise exception 'forbidden'; end if;
      if r.del then if cur.id is null then raise exception 'bad_data'; end if; r := cur; r.del := true;
      else
        if t.id is null or r.day is null or coalesce(d->>'k', '') not in ('in','out') or char_length(coalesce(d->>'why', '')) < 2 or jsonb_typeof(d->'at') is distinct from 'number' then raise exception 'bad_data'; end if;
        r.branch := t.branch; r.data := d || '{"manual":true}'::jsonb;
      end if;
    when 'adj' then     -- penalties and bonuses; a branch manager only proposes
      if cur.status is not null and cur.status <> 'pending' and not boss then raise exception 'forbidden'; end if;
      if t.id is null or r.day is null or coalesce(d->>'t', '') not in ('cut','bonus') or char_length(coalesce(d->>'why', '')) < 2 then raise exception 'bad_data'; end if;
      if t.id = me.id and me.role <> 'owner' then raise exception 'forbidden'; end if;
      if exists (select 1 from public.sc_rec s where s.kind = 'slip' and not s.del and s.data->>'m' = to_char(r.day, 'YYYY-MM')) then raise exception 'month_closed'; end if;
      if coalesce((d->>'days')::numeric, 0) < 0 or coalesce((d->>'amt')::numeric, 0) < 0 then raise exception 'bad_data'; end if;
      if boss then r.status := 'ok';
      elsif me.role = 'bm' and t.branch = me.branch and (cur.id is null or cur.who = me.id) then r.status := 'pending';
      else raise exception 'forbidden'; end if;
      r.branch := t.branch;
    when 'leave' then
      if cur.id is not null then
        if cur.emp = me.id and cur.status = 'pending' then r := cur; r.status := 'cancel'; elsif boss and cur.emp <> me.id then r := cur; r.status := 'cancel'; else raise exception 'forbidden'; end if;
      else
        if coalesce(d->>'t', '') not in ('annual','casual','sick','unpaid','late','early') or r.day is null or (d->>'to')::date < r.day or (d->>'to')::date > r.day + 90 then raise exception 'bad_data'; end if;
        r.emp := me.id; r.branch := me.branch; r.status := 'pending'; r.who := me.id;
        if exists (select 1 from public.sc_rec x where x.kind = 'leave' and x.emp = me.id and x.status in ('pending','ok') and not x.del and x.data->>'t' not in ('late','early') and coalesce(d->>'t', '') not in ('late','early')
                    and x.day <= (d->>'to')::date and (x.data->>'to')::date >= r.day) then raise exception 'overlap'; end if;
        r.data := (d - 'stage' - 'steps') || jsonb_build_object('stage', case when me.role <> 'bm' and exists (select 1 from public.sc_emp b where b.role = 'bm' and b.branch = me.branch and not b.off) then 'bm' else 'hr' end);
      end if;
    when 'adv' then
      if cur.id is not null then
        if cur.emp = me.id and cur.status = 'pending' then r := cur; r.status := 'cancel'; else raise exception 'forbidden'; end if;
      else
        if coalesce((d->>'amt')::numeric, 0) <= 0 or coalesce((d->>'n')::int, 1) not between 1 and 12 then raise exception 'bad_data'; end if;
        r.emp := me.id; r.branch := me.branch; r.status := 'pending'; r.day := public.sc_today(); r.who := me.id;
        r.data := jsonb_build_object('amt', round((d->>'amt')::numeric, 2), 'n', coalesce((d->>'n')::int, 1), 'why', left(d->>'why', 300));
      end if;
    when 'ask' then
      if cur.id is not null then raise exception 'forbidden'; end if;
      if coalesce(d->>'to', '') not in ('hr','bm','owner') or char_length(coalesce(d->>'txt', '')) < 3 then raise exception 'bad_data'; end if;
      r.emp := me.id; r.branch := me.branch; r.status := 'open'; r.day := public.sc_today(); r.who := me.id; r.data := jsonb_build_object('to', d->>'to', 'txt', left(d->>'txt', 1500));
    when 'task' then
      if me.role not in ('owner','hr','bm','chef','store') then raise exception 'forbidden'; end if;
      if cur.id is not null and cur.who is distinct from me.id and me.role <> 'owner' then raise exception 'forbidden'; end if;
      if me.role not in ('owner','hr') then r.branch := me.branch; if t.id is not null and t.branch is distinct from me.branch then raise exception 'forbidden'; end if; end if;
      if char_length(coalesce(d->>'n', '')) < 2 then raise exception 'bad_data'; end if;
      r.data := (d - 'done') || jsonb_build_object('done', coalesce(cur.data->'done', '{}'::jsonb));
      if coalesce((d->>'daily')::boolean, false) then r.day := null; end if;
    when 'gate' then
      if me.role not in ('sec','bm','owner') then raise exception 'forbidden'; end if;
      if me.role <> 'owner' then r.branch := me.branch; end if;
      if r.del and me.role = 'sec' then raise exception 'forbidden'; end if;
      if cur.id is null then r.day := public.sc_today(); r.data := (d - 'out') || jsonb_build_object('in', floor(extract(epoch from now()) * 1000));
      elsif r.del then r := cur; r.del := true;
      else r := cur; if cur.data ? 'out' then raise exception 'forbidden'; end if; r.data := cur.data || jsonb_build_object('out', floor(extract(epoch from now()) * 1000), 'outBy', me.id); end if;
    when 'cash' then    -- money entries never change: they are cancelled with a reason and written again
      if me.role not in ('acc','owner','bm') then raise exception 'forbidden'; end if;
      if cur.id is not null then
        if me.role = 'bm' or cur.status <> 'ok' or char_length(coalesce(d->>'why', '')) < 2 then raise exception 'forbidden'; end if;
        r := cur; r.status := 'void'; r.data := cur.data || jsonb_build_object('void', d->>'why', 'voidBy', me.id);
        if cur.data ? 'pair' then   -- a transfer is cancelled whole
          update public.sc_rec set status = 'void', data = data || jsonb_build_object('void', d->>'why', 'voidBy', me.id), rev = nextval('public.sc_rev') where kind = 'cash' and status = 'ok' and id <> cur.id and data->>'pair' = cur.data->>'pair';
        end if;
        if cur.data->>'ref' like 'adv:%' then update public.sc_rec set status = 'ok', rev = nextval('public.sc_rev') where kind = 'adv' and id = substr(cur.data->>'ref', 5); end if;
        if cur.data->>'ref' like 'slip:%' then update public.sc_rec set status = 'closed', rev = nextval('public.sc_rev') where kind = 'slip' and id = substr(cur.data->>'ref', 6); end if;
      else
        amt := round((d->>'amt')::numeric, 2);
        if amt is null or amt <= 0 or coalesce(d->>'dir', '') not in ('in','out') or coalesce(d->>'acc', '') not in ('safe','bank','wallet') or char_length(coalesce(d->>'cat', '')) < 2 or r.day is null or r.day > public.sc_today() then raise exception 'bad_data'; end if;
        r.data := (d - 'ref' - 'void' - 'pair') || jsonb_build_object('amt', amt); r.status := 'ok'; r.who := me.id;
        if me.role = 'bm' then r.branch := me.branch; r.status := 'pending'; r.data := r.data || '{"dir":"out"}'::jsonb; end if;
      end if;
    when 'sup' then
      if me.role not in ('acc','owner','store') then raise exception 'forbidden'; end if;
      if char_length(coalesce(d->>'n', '')) < 2 then raise exception 'bad_data'; end if;
    when 'bill' then
      if me.role not in ('acc','owner') then raise exception 'forbidden'; end if;
      if cur.id is not null then
        if exists (select 1 from public.sc_rec c where c.kind = 'cash' and c.status = 'ok' and c.data->>'ref' = 'bill:' || cur.id) or cur.data ? 'lines' then raise exception 'has_payments'; end if;
        r := cur; r.status := 'void';
      else
        amt := round((d->>'total')::numeric, 2);
        if amt is null or amt <= 0 or r.day is null or not exists (select 1 from public.sc_rec s where s.kind = 'sup' and s.id = d->>'sup') then raise exception 'bad_data'; end if;
        r.data := (d - 'lines') || jsonb_build_object('total', amt); r.status := 'ok';
      end if;
    when 'item' then
      if me.role not in ('owner','acc','store') then raise exception 'forbidden'; end if;
      if char_length(coalesce(d->>'n', '')) < 2 or char_length(coalesce(d->>'u', '')) < 1 then raise exception 'bad_data'; end if;
      if r.del and exists (select 1 from public.sc_stock s where s.item = r.id and s.qty <> 0) then raise exception 'has_stock'; end if;
    when 'recipe' then
      if not (me.role = 'owner' or (me.role in ('store','chef') and me.branch is null)) then raise exception 'forbidden'; end if;
      if jsonb_typeof(d->'lines') is distinct from 'array' then raise exception 'bad_data'; end if;
    when 'wday' then    -- a place confirms it threw nothing away today
      if me.role not in ('chef','bm','store') then raise exception 'forbidden'; end if;
      r.id := coalesce(me.branch, 'main') || ':' || public.sc_today(); r.branch := me.branch; r.day := public.sc_today(); r.emp := null; r.data := '{}'::jsonb; r.who := me.id; r.del := false;
    else raise exception 'bad_kind';
  end case;
  return public.sc_put(me, k || case when r.del then '_del' when cur.id is null then '_new' else '_edit' end, r);
end $$;

-- approve or refuse: leaves, advances, penalties, branch expenses, and replies to staff requests
create or replace function public.sc_decide(p_token uuid, p_kind text, p_id text, p_ok boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); r public.sc_rec; step jsonb;
begin
  select * into r from public.sc_rec where kind = p_kind and id = p_id and not del for update;
  if r.id is null or public.sc_can_read(me, r) is not true then raise exception 'forbidden'; end if;
  if r.emp = me.id and me.role <> 'owner' then raise exception 'own_request'; end if;
  if r.status not in ('pending','open') then raise exception 'already'; end if;
  step := jsonb_build_object('by', me.id, 'ok', p_ok, 'note', left(coalesce(p_note, ''), 500), 'at', floor(extract(epoch from now()) * 1000));
  r.data := r.data || jsonb_build_object('steps', coalesce(r.data->'steps', '[]'::jsonb) || step);
  case p_kind
    when 'leave' then
      if me.role in ('owner','hr') then r.status := case when p_ok then 'ok' else 'no' end; r.data := r.data || '{"stage":"done"}'::jsonb;
      elsif me.role = 'bm' and r.data->>'stage' = 'bm' then
        if p_ok then r.data := r.data || '{"stage":"hr"}'::jsonb; else r.status := 'no'; r.data := r.data || '{"stage":"done"}'::jsonb; end if;
      else raise exception 'forbidden'; end if;
    when 'adv', 'adj' then
      if me.role not in ('owner','hr') then raise exception 'forbidden'; end if;
      r.status := case when p_ok then 'ok' else 'no' end;
    when 'cash' then
      if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
      r.status := case when p_ok then 'ok' else 'no' end;
    when 'ask' then r.status := 'done'; r.data := r.data || jsonb_build_object('reply', left(p_note, 1500));
    else raise exception 'bad_kind';
  end case;
  return public.sc_put(me, p_kind || case when p_ok then '_ok' else '_no' end, r);
end $$;

-- the employee ticks a task (daily tasks are ticked per day)
create or replace function public.sc_task_done(p_token uuid, p_id text, p_on boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); r public.sc_rec; key text;
begin
  select * into r from public.sc_rec where kind = 'task' and id = p_id and not del for update;
  if r.id is null or public.sc_can_read(me, r) is not true then raise exception 'forbidden'; end if;
  key := case when coalesce((r.data->>'daily')::boolean, false) then public.sc_today()::text else 'x' end;
  if coalesce((r.data->>'daily')::boolean, false) and r.emp is null and r.branch is null then key := key || ':' || coalesce(me.branch, 'main'); end if;
  r.data := jsonb_set(r.data, '{done}', case when p_on then coalesce(r.data->'done', '{}'::jsonb) || jsonb_build_object(key, jsonb_build_object('by', me.id, 'at', floor(extract(epoch from now()) * 1000), 'note', left(coalesce(p_note, ''), 200)))
    else coalesce(r.data->'done', '{}'::jsonb) - key end);
  return public.sc_put(me, 'task_tick', r);
end $$;

-- ---------- attendance: the employee checks in and out from the branch ----------
create or replace function public.sc_punch(p_token uuid, p_k text, p_lat float8 default null, p_lng float8 default null, p_acc float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp; last public.sc_rec; b jsonb; dist float8; lim float8; r public.sc_rec; ms bigint := floor(extract(epoch from now()) * 1000);
begin
  me := public.sc_me(p_token);
  perform 1 from public.sc_emp where id = me.id for update;   -- two taps at once make one punch
  if coalesce(p_k, '') not in ('in','out') then raise exception 'bad_data'; end if;
  select * into last from public.sc_rec where kind = 'punch' and emp = me.id and not del and (data->>'at')::bigint > ms - 18 * 3600000 order by (data->>'at')::bigint desc limit 1;
  if p_k = 'in' and last.data->>'k' = 'in' then return jsonb_build_object('err', 'already_in'); end if;
  if p_k = 'out' and last.data->>'k' is distinct from 'in' then return jsonb_build_object('err', 'not_in'); end if;
  if me.branch is not null then select x into b from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'branches'), '[]'::jsonb)) x where x->>'id' = me.branch limit 1;
  else select c.data->'hq' into b from public.sc_rec c where c.kind = 'conf' and c.id = 'rules'; end if;
  if jsonb_typeof(b->'lat') = 'number' and jsonb_typeof(b->'lng') = 'number' then
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then return jsonb_build_object('err', 'need_location'); end if;
    dist := public.sz_dist_m(p_lat, p_lng, (b->>'lat')::float8, (b->>'lng')::float8);
    lim := coalesce((b->>'r')::float8, 150) + least(greatest(coalesce(p_acc, 0), 0), 100);
    if dist > lim then return jsonb_build_object('err', 'far', 'm', round(dist)); end if;
  end if;
  r.kind := 'punch'; r.id := replace(gen_random_uuid()::text, '-', ''); r.emp := me.id; r.branch := me.branch;
  r.day := case when p_k = 'out' then last.day else public.sc_today() end;   -- a night shift ends on the day it started
  r.data := jsonb_strip_nulls(jsonb_build_object('k', p_k, 'at', ms, 'dist', round(dist), 'acc', round(p_acc), 'noloc', case when dist is null then true end));
  return public.sc_put(me, 'punch', r) || jsonb_build_object('at', ms);
end $$;

-- ---------- payroll ----------
create or replace function public.sc_close(p_token uuid, p_month text, p_slips jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); s jsonb; r public.sc_rec; n int := 0;
begin
  if me.role not in ('owner','hr') then raise exception 'forbidden'; end if;
  if coalesce(p_month, '') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'bad_data'; end if;
  if (p_month || '-01')::date + interval '1 month' > public.sc_today() then raise exception 'month_open'; end if;
  perform pg_advisory_xact_lock(hashtext('sc_close' || p_month));
  if exists (select 1 from public.sc_rec where kind = 'slip' and not del and data->>'m' = p_month) then raise exception 'month_closed'; end if;
  for s in select x from jsonb_array_elements(p_slips) t(x) loop
    if not exists (select 1 from public.sc_emp where id = s->>'emp') or coalesce((s->>'net')::numeric, -1) < 0 then raise exception 'bad_data'; end if;
    r := null; r.kind := 'slip'; r.id := (s->>'emp') || ':' || p_month; r.emp := s->>'emp'; r.day := (p_month || '-01')::date; r.status := 'closed'; r.data := s || jsonb_build_object('m', p_month); r.del := false;
    select branch into r.branch from public.sc_emp where id = r.emp;
    perform public.sc_put(me, 'slip_close', r); n := n + 1;
  end loop;
  return jsonb_build_object('n', n);
end $$;
create or replace function public.sc_reopen(p_token uuid, p_month text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token);
begin
  if me.role <> 'owner' then raise exception 'forbidden'; end if;
  if exists (select 1 from public.sc_rec where kind = 'slip' and not del and data->>'m' = p_month and status = 'paid') then raise exception 'has_payments'; end if;
  update public.sc_rec set del = true, rev = nextval('public.sc_rev') where kind = 'slip' and data->>'m' = p_month;
  perform public.sc_note(me.id, 'slip_reopen', p_month, null, null);
  return '{"ok":true}'::jsonb;
end $$;

-- accounts pay a supplier bill, an approved advance, or a closed payslip: one cash entry tied to it
create or replace function public.sc_pay(p_token uuid, p_kind text, p_id text, p_acc text, p_amt numeric default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); r public.sc_rec; c public.sc_rec; amt numeric; paid numeric; ref text := p_kind || ':' || p_id;
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if coalesce(p_acc, '') not in ('safe','bank','wallet') then raise exception 'bad_data'; end if;
  select * into r from public.sc_rec where kind = p_kind and id = p_id and not del for update;
  if r.id is null then raise exception 'bad_data'; end if;
  if r.emp = me.id and me.role <> 'owner' and p_kind = 'adv' and r.status <> 'ok' then raise exception 'forbidden'; end if;
  c.kind := 'cash'; c.id := replace(gen_random_uuid()::text, '-', ''); c.day := public.sc_today(); c.status := 'ok'; c.branch := r.branch; c.emp := r.emp; c.who := me.id; c.del := false;
  if p_kind = 'bill' then
    if r.status <> 'ok' then raise exception 'already'; end if;
    select coalesce(sum((x.data->>'amt')::numeric), 0) into paid from public.sc_rec x where x.kind = 'cash' and x.status = 'ok' and x.data->>'ref' = ref;
    amt := round(coalesce(p_amt, (r.data->>'total')::numeric - paid), 2);
    if amt <= 0 or amt > (r.data->>'total')::numeric - paid then raise exception 'too_much'; end if;
  elsif p_kind = 'adv' then
    if r.status <> 'ok' then raise exception 'already'; end if;
    amt := (r.data->>'amt')::numeric; r.status := 'paid'; r.data := r.data || jsonb_build_object('from', to_char(public.sc_today(), 'YYYY-MM')); perform public.sc_put(me, 'adv_paid', r);
  elsif p_kind = 'slip' then
    if r.status <> 'closed' then raise exception 'already'; end if;
    amt := (r.data->>'net')::numeric; r.status := 'paid'; perform public.sc_put(me, 'slip_paid', r);
  else raise exception 'bad_kind'; end if;
  c.data := jsonb_build_object('dir', 'out', 'amt', amt, 'acc', p_acc, 'ref', ref, 'cat', case p_kind when 'bill' then 'موردين' when 'adv' then 'سلف' else 'مرتبات' end,
    'note', case when p_kind = 'bill' then coalesce((select s.data->>'n' from public.sc_rec s where s.kind = 'sup' and s.id = r.data->>'sup'), '') else (select e.name from public.sc_emp e where e.id = r.emp) end);
  if amt > 0 then perform public.sc_put(me, 'cash_new', c); end if;
  return jsonb_build_object('ok', true);
end $$;

-- money moved between the company's own accounts: both sides are written together or not at all
create or replace function public.sc_transfer(p_token uuid, p_amt numeric, p_from text, p_to text, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); r public.sc_rec; pair text := replace(gen_random_uuid()::text, '-', ''); amt numeric := round(p_amt, 2); d jsonb;
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if amt is null or amt <= 0 or coalesce(p_from, '') not in ('safe','bank','wallet') or coalesce(p_to, '') not in ('safe','bank','wallet') or p_from = p_to then raise exception 'bad_data'; end if;
  d := jsonb_build_object('amt', amt, 'cat', 'تحويل بين الحسابات', 'note', left(p_note, 300), 'pair', pair);
  r.kind := 'cash'; r.day := public.sc_today(); r.status := 'ok'; r.who := me.id; r.del := false;
  r.id := pair || '-o'; r.data := d || jsonb_build_object('dir', 'out', 'acc', p_from); perform public.sc_put(me, 'cash_new', r);
  r.id := pair || '-i'; r.data := d || jsonb_build_object('dir', 'in', 'acc', p_to); perform public.sc_put(me, 'cash_new', r);
  return jsonb_build_object('id', pair);
end $$;

-- ---------- stock ----------
create or replace function public.sc_mv(me public.sc_emp, p_loc text, p_item text, p_q numeric, p_cost numeric, p_type text, p_ref text, p_note text, p_neg boolean default false, p_day date default null) returns numeric
language plpgsql security definer set search_path = '' as $$
declare s public.sc_stock; c numeric;
begin
  if p_q is null or p_q = 0 then return 0; end if;
  if not exists (select 1 from public.sc_rec i where i.kind = 'item' and i.id = p_item) then raise exception 'bad_item'; end if;
  insert into public.sc_stock (loc, item) values (p_loc, p_item) on conflict do nothing;
  select * into s from public.sc_stock where loc = p_loc and item = p_item for update;
  if p_q < 0 and s.qty + p_q < 0 and not p_neg then raise exception 'no_stock' using detail = p_item; end if;
  c := coalesce(p_cost, s.avg);
  update public.sc_stock set qty = s.qty + p_q, avg = case when p_q > 0 and p_cost is not null then case when s.qty > 0 then round((s.qty * s.avg + p_q * p_cost) / (s.qty + p_q), 4) else p_cost end else s.avg end,
    rev = nextval('public.sc_rev') where loc = p_loc and item = p_item;
  insert into public.sc_move (day, loc, item, qty, cost, type, ref, note, who) values (coalesce(p_day, public.sc_today()), p_loc, p_item, p_q, c, p_type, p_ref, p_note, me.id);
  return c;
end $$;

create or replace function public.sc_stock_do(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sc_emp := public.sc_me(p_token); t text := p->>'t'; v_loc text := coalesce(nullif(p->>'loc', ''), me.branch, 'main'); l jsonb; q numeric; c numeric; have numeric;
  main_store boolean := me.role = 'owner' or (me.role = 'store' and me.branch is null); r public.sc_rec; out_lines jsonb := '[]'::jsonb; total numeric := 0; n int := 0; costs jsonb := '{}'::jsonb;
  nid text := replace(gen_random_uuid()::text, '-', '');
begin
  if me.role not in ('owner','acc','store','chef','bm') then raise exception 'forbidden'; end if;
  if not (main_store or me.role = 'acc') and v_loc is distinct from me.branch then raise exception 'forbidden'; end if;
  if v_loc <> 'main' and not exists (select 1 from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'branches'), '[]'::jsonb)) b where b->>'id' = v_loc) then raise exception 'bad_data'; end if;
  if t in ('in','waste','use','count','req') and (jsonb_typeof(p->'lines') is distinct from 'array' or jsonb_array_length(p->'lines') not between 1 and 200) then raise exception 'bad_data'; end if;

  if t = 'in' then              -- goods received from a supplier; makes the supplier's bill
    if me.role not in ('owner','acc','store') then raise exception 'forbidden'; end if;
    if not exists (select 1 from public.sc_rec s where s.kind = 'sup' and s.id = p->>'sup') then raise exception 'bad_sup'; end if;
    for l in select x from jsonb_array_elements(p->'lines') y(x) loop
      q := round((l->>'q')::numeric, 3); c := round((l->>'p')::numeric, 4);
      if q is null or q <= 0 or c is null or c < 0 then raise exception 'bad_data'; end if;
      perform public.sc_mv(me, v_loc, l->>'i', q, c, 'in', 'bill:' || nid, p->>'no'); total := total + q * c;
      out_lines := out_lines || jsonb_build_object('i', l->>'i', 'q', q, 'p', c);
    end loop;
    r.kind := 'bill'; r.id := nid; r.day := public.sc_today(); r.status := 'ok'; r.branch := nullif(v_loc, 'main'); r.del := false;
    r.data := jsonb_build_object('sup', p->>'sup', 'no', left(p->>'no', 60), 'total', round(total, 2), 'lines', out_lines, 'loc', v_loc);
    perform public.sc_put(me, 'stock_in', r);
  elsif t in ('waste','use') then
    if me.role = 'acc' then raise exception 'forbidden'; end if;
    if char_length(coalesce(p->>'why', '')) < 2 then raise exception 'bad_data'; end if;
    for l in select x from jsonb_array_elements(p->'lines') y(x) loop
      q := round((l->>'q')::numeric, 3); if q is null or q <= 0 then raise exception 'bad_data'; end if;
      perform public.sc_mv(me, v_loc, l->>'i', -q, null, t, nid, p->>'why');
    end loop;
    perform public.sc_note(me.id, 'stock_' || t, v_loc, null, p);
  elsif t = 'count' then
    if me.role = 'chef' then raise exception 'forbidden'; end if;
    for l in select x from jsonb_array_elements(p->'lines') y(x) loop
      q := round((l->>'q')::numeric, 3); if q is null or q < 0 then raise exception 'bad_data'; end if;
      select s.qty into have from public.sc_stock s where s.loc = v_loc and s.item = l->>'i' for update;
      select s.avg into c from public.sc_stock s where s.loc = v_loc and s.item = l->>'i';
      perform public.sc_mv(me, v_loc, l->>'i', q - coalesce(have, 0), null, 'count', nid, p->>'why', true);
      out_lines := out_lines || jsonb_build_object('i', l->>'i', 'b', coalesce(have, 0), 'q', q); costs := costs || jsonb_build_object(l->>'i', coalesce(c, 0));
    end loop;
    insert into public.sc_rec (kind, id, branch, day, status, data, who) values ('cnt', nid, nullif(v_loc, 'main'), public.sc_today(), 'ok', jsonb_build_object('lines', out_lines, 'cost', costs), me.id);
    perform public.sc_note(me.id, 'stock_count', v_loc, null, p);
  elsif t = 'req' then          -- a branch asks the main store for goods
    if v_loc = 'main' or me.role = 'acc' then raise exception 'bad_data'; end if;
    for l in select x from jsonb_array_elements(p->'lines') y(x) loop
      q := round((l->>'q')::numeric, 3); if q is null or q <= 0 or not exists (select 1 from public.sc_rec i where i.kind = 'item' and i.id = l->>'i') then raise exception 'bad_data'; end if;
      out_lines := out_lines || jsonb_build_object('i', l->>'i', 'q', q);
    end loop;
    r.kind := 'sreq'; r.id := nid; r.branch := v_loc; r.day := public.sc_today(); r.status := 'new'; r.data := jsonb_build_object('lines', out_lines, 'note', left(p->>'why', 300)); r.del := false;
    perform public.sc_put(me, 'sreq_new', r);
  elsif t in ('ship','recv','refuse') then
    select * into r from public.sc_rec where kind = 'sreq' and id = p->>'id' and not del for update;
    if r.id is null then raise exception 'bad_data'; end if;
    if t = 'ship' then          -- leaves the main store now; joins the branch stock when the branch confirms it
      if not main_store then raise exception 'forbidden'; end if; if r.status <> 'new' then raise exception 'already'; end if;
      for l in select x from jsonb_array_elements(r.data->'lines') y(x) loop
        q := greatest(0, round(coalesce((p->'q'->>(l->>'i'))::numeric, (l->>'q')::numeric), 3)); c := public.sc_mv(me, 'main', l->>'i', -q, null, 'ship', r.id, r.branch); n := n + (q > 0)::int;
        out_lines := out_lines || (l || jsonb_build_object('s', q, 'c', c));
      end loop;
      if n = 0 then raise exception 'bad_data'; end if;
      r.status := 'sent'; r.data := r.data || jsonb_build_object('lines', out_lines, 'sentBy', me.id, 'sentAt', floor(extract(epoch from now()) * 1000));
    elsif t = 'recv' then
      if not (me.role = 'owner' or (me.role in ('bm','chef','store') and me.branch is not distinct from r.branch)) then raise exception 'forbidden'; end if; if r.status <> 'sent' then raise exception 'already'; end if;
      for l in select x from jsonb_array_elements(r.data->'lines') y(x) loop
        q := round(coalesce((p->'q'->>(l->>'i'))::numeric, (l->>'s')::numeric), 3); if q < 0 or q > (l->>'s')::numeric then raise exception 'too_much'; end if;
        perform public.sc_mv(me, r.branch, l->>'i', q, (l->>'c')::numeric, 'recv', r.id, null);
        out_lines := out_lines || (l || jsonb_build_object('g', q));
      end loop;
      r.status := 'done'; r.data := r.data || jsonb_build_object('lines', out_lines, 'gotBy', me.id, 'gotAt', floor(extract(epoch from now()) * 1000));
    else
      if not (main_store or r.branch is not distinct from me.branch) then raise exception 'forbidden'; end if; if r.status <> 'new' then raise exception 'already'; end if;
      r.status := 'no'; r.data := r.data || jsonb_build_object('why', left(p->>'why', 300));
    end if;
    perform public.sc_put(me, 'sreq_' || t, r);
  else raise exception 'bad_kind'; end if;
  return jsonb_build_object('id', nid, 'total', round(total, 2));
end $$;

create or replace function public.sc_moves(p_token uuid, p_from date, p_to date, p_loc text default null, p_item text default null, p_type text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token);
begin
  if me.role not in ('owner','acc','store','chef','bm') then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', floor(extract(epoch from m.at) * 1000), 'day', m.day, 'l', m.loc, 'i', m.item, 'q', m.qty, 'c', case when me.role in ('owner','acc','store') then m.cost end, 't', m.type, 'n', m.note, 'by', m.who))
    from (select * from public.sc_move m where m.day between p_from and p_to and (p_loc is null or m.loc = p_loc) and (p_item is null or m.item = p_item) and (p_type is null or m.type = p_type)
            and (me.role in ('owner','acc') or (me.role = 'store' and me.branch is null) or m.loc = me.branch) order by m.day desc, m.id desc limit case when p_type is null then 1000 else 5000 end) m), '[]'::jsonb);
end $$;

-- take what was sold out of each branch's stock, once per branch per finished day, from the day the owner or main store switched it on
create or replace function public.sc_auto(p_token uuid, p_on boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); f date; dd date; b text; u record; n int := 0; mk public.sc_rec;
begin
  if p_on is not null then
    if not (me.role = 'owner' or (me.role = 'store' and me.branch is null)) then raise exception 'forbidden'; end if;
    mk.kind := 'conf'; mk.id := 'auto'; mk.del := false; mk.data := case when p_on then jsonb_build_object('from', public.sc_today()) else '{}'::jsonb end;
    perform public.sc_put(me, 'auto', mk); return '{"n":0}'::jsonb;
  end if;
  if me.role not in ('owner','acc','store','chef','bm') then raise exception 'forbidden'; end if;
  select (data->>'from')::date into f from public.sc_rec where kind = 'conf' and id = 'auto' and not del;
  if f is null then return '{"n":0}'::jsonb; end if;
  perform pg_advisory_xact_lock(hashtext('sc_auto'));
  for b in select x->>'id' from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'branches'), '[]'::jsonb)) x loop
    for dd in select g::date from generate_series(greatest(f, public.sc_today() - 45), public.sc_today() - 1, interval '1 day') g loop
      continue when exists (select 1 from public.sc_rec where kind = 'sday' and id = b || ':' || dd);
      insert into public.sc_rec (kind, id, branch, day, who) values ('sday', b || ':' || dd, b, dd, 'auto');
      for u in select i->>'i' as item, sum((i->>'q')::numeric * (ln->>'q')::numeric) as q
                 from public.sz_orders o cross join lateral jsonb_array_elements(coalesce(o.data->'lines', '[]'::jsonb)) ln
                 join public.sc_rec rc on rc.kind = 'recipe' and not rc.del and rc.data->>'key' = (ln->>'id') || '|' || coalesce(ln->>'l', '')
                 cross join lateral jsonb_array_elements(rc.data->'lines') i
                where o.branch = b and o.status = 'done' and o.updated_at >= dd::timestamp at time zone 'Africa/Cairo'
                  and (to_timestamp(coalesce((o.data->>'closedAt')::numeric, (o.data->>'at')::numeric)::float8 / 1000) at time zone 'Africa/Cairo')::date = dd
                group by 1 loop
        perform public.sc_mv(me, b, u.item, -round(u.q, 3), null, 'sale', b || ':' || dd, null, true, dd); n := n + 1;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('n', n);
end $$;

-- ---------- sales from the branches system (same arithmetic as calc() in src/app.js) ----------
create or replace function public.sc_calc(o jsonb, st jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare sub numeric; disc numeric := 0; base numeric; net numeric; sv numeric := 0; tr numeric := 0; vat numeric; fee numeric; vp numeric := coalesce((st->>'vat')::numeric, 0); ty text := o->>'type';
begin
  select coalesce(sum((l->>'p')::numeric * (l->>'q')::numeric), 0) into sub from jsonb_array_elements(coalesce(o->'lines', '[]'::jsonb)) l;
  if jsonb_typeof(o->'disc') = 'object' then disc := case when o->'disc'->>'kind' = 'pct' then round(sub * (o->'disc'->>'val')::numeric / 100, 2) else least((o->'disc'->>'val')::numeric, sub) end; end if;
  base := sub - disc; net := case when coalesce((st->>'vatIncluded')::boolean, false) then base / (1 + vp / 100) else base end;
  if coalesce((st->'serviceOn'->>ty)::boolean, false) and not coalesce((o->>'noService')::boolean, false) then sv := round(net * coalesce((st->>'service')::numeric, 0) / 100, 2); end if;
  if coalesce((st->'tourismOn'->>ty)::boolean, false) and not coalesce((o->>'noTax')::boolean, false) then tr := round(net * coalesce((st->>'tourism')::numeric, 0) / 100, 2); end if;
  vat := case when coalesce((o->>'noTax')::boolean, false) then 0 else round((net + sv) * vp / 100, 2) end;
  fee := case when ty = 'delivery' then coalesce(nullif(o->>'fee', '')::numeric, 0) else 0 end;
  return jsonb_build_object('t', round(net + sv + tr + vat + fee, 2), 'tax', vat + tr, 'disc', disc);
end $$;

create or replace function public.sc_sales(p_token uuid, p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); st jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb); f timestamptz; u timestamptz;
begin
  if me.role not in ('owner','acc','bm') then raise exception 'forbidden'; end if;
  if p_to - p_from > 400 then raise exception 'bad_data'; end if;
  f := p_from::timestamp at time zone 'Africa/Cairo'; u := (p_to + 1)::timestamp at time zone 'Africa/Cairo';
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(to_jsonb(z)) from (
      select x.branch as b, x.day, count(*) as n, sum((x.c->>'t')::numeric) as t, sum((x.c->>'tax')::numeric) as tax, sum((x.c->>'disc')::numeric) as disc,
             sum((x.c->>'t')::numeric) filter (where x.ty = 'dine') as dine, sum((x.c->>'t')::numeric) filter (where x.ty = 'pickup') as pickup, sum((x.c->>'t')::numeric) filter (where x.ty = 'delivery') as delivery
        from (select o.branch, o.data->>'type' as ty, (to_timestamp((o.data->>'at')::float8 / 1000) at time zone 'Africa/Cairo')::date as day, public.sc_calc(o.data, st) as c
                from public.sz_orders o where o.status = 'done' and (me.role <> 'bm' or o.branch = me.branch)
                 and to_timestamp((o.data->>'at')::float8 / 1000) >= f and to_timestamp((o.data->>'at')::float8 / 1000) < u) x group by 1, 2 order by 2) z), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(z)) from (
      select ln->>'id' as id, max(ln->>'n') as n, coalesce(ln->>'l', '') as l, o.branch as b, sum((ln->>'q')::numeric) as q, sum((ln->>'q')::numeric * (ln->>'p')::numeric) as v
        from public.sz_orders o cross join lateral jsonb_array_elements(coalesce(o.data->'lines', '[]'::jsonb)) ln
       where o.status = 'done' and (me.role <> 'bm' or o.branch = me.branch) and to_timestamp((o.data->>'at')::float8 / 1000) >= f and to_timestamp((o.data->>'at')::float8 / 1000) < u
       group by 1, 3, 4) z), '[]'::jsonb),
    'shifts', coalesce((select jsonb_agg(jsonb_build_object('b', s.branch, 'n', (select t.name from public.sz_staff t where t.id = s.staff_id), 'open', s.data->'openAt', 'close', s.data->'closeAt', 'total', s.data->'total', 'counted', s.data->'counted', 'float', s.data->'float', 'diff', s.data->'diff') order by s.created_at desc)
        from public.sz_shifts s where s.closed and to_timestamp((s.data->>'closeAt')::float8 / 1000) >= f and to_timestamp((s.data->>'closeAt')::float8 / 1000) < u and (me.role <> 'bm' or s.branch = me.branch)), '[]'::jsonb),
    'stock', case when me.role = 'bm' then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('l', m.loc, 't', m.type, 'v', m.v)) from (select loc, type, round(sum(qty * cost), 2) as v from public.sc_move where day between p_from and p_to group by 1, 2) m), '[]'::jsonb) end
  );
end $$;

-- customers and their orders (owner and accounts)
create or replace function public.sc_custs(p_token uuid, p_q text default '', p_phone text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); st jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb); v_q text := btrim(coalesce(p_q, ''));
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if p_phone is not null then
    return jsonb_build_object('c', (select c.data from public.sz_customers c where c.phone = p_phone),
      'sum', (select jsonb_build_object('cnt', count(*), 't', coalesce(sum((public.sc_calc(y.data, st)->>'t')::numeric), 0)) from public.sz_orders y where y.data->'cust'->>'phone' = p_phone and y.status = 'done'), 'orders', coalesce((select jsonb_agg(jsonb_build_object('no', o.no, 'at', o.data->'at', 'b', o.branch, 'ty', o.data->'type', 'st', o.status, 't', (public.sc_calc(o.data, st)->>'t')::numeric,
        'lines', (select jsonb_agg(jsonb_build_object('n', l->'n', 'l', l->'l', 'q', l->'q')) from jsonb_array_elements(coalesce(o.data->'lines', '[]'::jsonb)) l)) order by o.created_at desc)
      from (select * from public.sz_orders x where x.data->'cust'->>'phone' = p_phone order by x.created_at desc limit 100) o), '[]'::jsonb));
  end if;
  return coalesce((select jsonb_agg(to_jsonb(z)) from (
    select a.phone, coalesce(max(c.data->>'n'), max(a.n)) as n, count(a.t) as cnt, coalesce(sum(a.t), 0) as t, max(a.at) as last
      from (select o.data->'cust'->>'phone' as phone, o.data->'cust'->>'n' as n, (o.data->>'at')::numeric as at, case when o.status = 'done' then (public.sc_calc(o.data, st)->>'t')::numeric end as t
              from public.sz_orders o where o.data->'cust'->>'phone' is not null
            union all select c.phone, c.data->>'n', null, null from public.sz_customers c) a left join public.sz_customers c on c.phone = a.phone
     where v_q = '' or position(v_q in a.phone) > 0 or position(v_q in coalesce(a.n, '')) > 0
     group by a.phone order by 4 desc, 5 desc nulls last limit 200) z), '[]'::jsonb);
end $$;

create or replace function public.sc_audit_list(p_token uuid, p_before bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token);
begin
  if me.role <> 'owner' then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', floor(extract(epoch from a.at) * 1000), 'by', a.who, 'act', a.act, 'ref', a.ref, 'b', a.before, 'a', a.after))
    from (select * from public.sc_audit a where a.act not in ('punch','task_tick') and (p_before is null or a.id < p_before) order by a.id desc limit 150) a), '[]'::jsonb);
end $$;

-- ---------- who may call what: only the entry points, never the helpers ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname like 'sc\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('sc_login','sc_logout','sc_pin','sc_pull','sc_emp_save','sc_save','sc_decide','sc_task_done','sc_punch','sc_close','sc_reopen','sc_pay','sc_transfer','sc_stock_do','sc_moves','sc_auto','sc_sales','sc_custs','sc_audit_list') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    end if;
  end loop;
end $$;

-- the admin of the branches system becomes the owner here: code 1, same PIN
insert into public.sc_emp (id, code, name, role, pin_hash, data)
select 'own-' || s.id, row_number() over (order by s.id), s.name, 'owner', s.pin_hash, '{"job":"المدير العام"}'::jsonb
  from public.sz_staff s where s.role = 'admin' and not s.off and not exists (select 1 from public.sc_emp)
on conflict do nothing;
insert into public.sc_rec (kind, id, who, data) values
  ('conf', 'rules', 'auto', '{"grace":15,"q":60,"h":120,"absent":1,"ot":0,"annual":21,"casual":6}'),
  ('shift', 'day', 'auto', '{"n":"صباحي","a":"10:00","z":"18:00"}'),
  ('shift', 'night', 'auto', '{"n":"مسائي","a":"18:00","z":"02:00"}')
on conflict do nothing;
