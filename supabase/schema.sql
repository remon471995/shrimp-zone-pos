-- Shrimp Zone: call center + branches system (tables prefixed sz_).
-- Browsers never touch tables directly: RLS is on with no policies, and every read/write goes
-- through the security-definer functions below, which check a staff session token.
create extension if not exists pgcrypto with schema extensions;

create sequence if not exists public.sz_rev;
create sequence if not exists public.sz_order_no start 1001;

create table if not exists public.sz_staff (
  id text primary key,
  name text not null,
  role text not null check (role in ('admin','sup','call','cash')),
  branch text,
  pin_hash text not null,
  off boolean not null default false,
  rev bigint not null default nextval('public.sz_rev'),
  updated_at timestamptz not null default now()
);
create table if not exists public.sz_sessions (
  token uuid primary key default gen_random_uuid(),
  staff_id text not null references public.sz_staff(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create table if not exists public.sz_login_fail (at timestamptz not null default now());
create table if not exists public.sz_docs (
  key text primary key check (key in ('settings','branches','areas','drivers','menu','off')),
  data jsonb not null,
  rev bigint not null default nextval('public.sz_rev'),
  updated_at timestamptz not null default now()
);
create table if not exists public.sz_customers (
  phone text primary key check (phone ~ '^01[0125][0-9]{8}$'),
  data jsonb not null,
  rev bigint not null default nextval('public.sz_rev'),
  updated_at timestamptz not null default now()
);
create table if not exists public.sz_orders (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{4,40}$'),
  no integer not null unique default nextval('public.sz_order_no'),
  branch text,
  status text not null,
  src text,
  data jsonb not null,
  created_at timestamptz not null default now(),
  rev bigint not null default nextval('public.sz_rev'),
  updated_at timestamptz not null default now()
);
create index if not exists sz_orders_rev on public.sz_orders (rev);
create index if not exists sz_orders_created on public.sz_orders (created_at desc);
create index if not exists sz_customers_rev on public.sz_customers (rev);
create table if not exists public.sz_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  data jsonb not null,
  rev bigint not null default nextval('public.sz_rev')
);
create index if not exists sz_audit_rev on public.sz_audit (rev);

alter table public.sz_staff enable row level security;
alter table public.sz_sessions enable row level security;
alter table public.sz_login_fail enable row level security;
alter table public.sz_docs enable row level security;
alter table public.sz_customers enable row level security;
alter table public.sz_orders enable row level security;
alter table public.sz_audit enable row level security;

-- ---------- helpers ----------
create or replace function public.sz_me(p_token uuid) returns public.sz_staff
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff;
begin
  select st.* into s from public.sz_sessions se join public.sz_staff st on st.id = se.staff_id
   where se.token = p_token and not st.off and se.last_seen > now() - interval '30 days';
  if s.id is null then raise exception 'no_session' using errcode = '28000'; end if;
  update public.sz_sessions set last_seen = now() where token = p_token and last_seen < now() - interval '5 minutes';
  return s;
end $$;

create or replace function public.sz_staff_json(s public.sz_staff) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'n', s.name, 'role', s.role, 'branch', s.branch, 'off', s.off)
$$;

-- ---------- login with a PIN ----------
create or replace function public.sz_login(p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; t uuid;
begin
  if (select count(*) from public.sz_login_fail where at > now() - interval '1 minute') >= 20 then raise exception 'too_many'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
  select * into s from public.sz_staff st where not st.off and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then
    insert into public.sz_login_fail default values;
    delete from public.sz_login_fail where at < now() - interval '1 hour';
    raise exception 'bad_pin';
  end if;
  insert into public.sz_sessions (staff_id) values (s.id) returning token into t;
  delete from public.sz_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t, 'me', public.sz_staff_json(s));
end $$;

create or replace function public.sz_logout(p_token uuid) returns void
language sql security definer set search_path = '' as $$ delete from public.sz_sessions where token = p_token $$;

-- a supervisor types their PIN on someone else's screen
create or replace function public.sz_check_sup(p_token uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff;
begin
  perform public.sz_me(p_token);
  if (select count(*) from public.sz_login_fail where at > now() - interval '1 minute') >= 20 then raise exception 'too_many'; end if;
  select * into s from public.sz_staff st where not st.off and st.role in ('sup','admin') and p_pin ~ '^[0-9]{4,8}$' and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then insert into public.sz_login_fail default values; return null; end if;
  return public.sz_staff_json(s);
end $$;

-- ---------- read everything changed since a revision ----------
create or replace function public.sz_pull(p_token uuid, p_since bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sz_staff := public.sz_me(p_token); since bigint := coalesce(p_since, 0);
begin
  return jsonb_build_object(
    'rev', (select last_value from public.sz_rev),
    'me', public.sz_staff_json(me),
    'docs', coalesce((select jsonb_object_agg(d.key, d.data) from public.sz_docs d where d.rev > since), '{}'::jsonb),
    'staff', coalesce((select jsonb_agg(public.sz_staff_json(s)) from public.sz_staff s where s.rev > since), '[]'::jsonb),
    'customers', case when me.role = 'cash' then '[]'::jsonb else coalesce((select jsonb_agg(c.data) from public.sz_customers c where c.rev > since), '[]'::jsonb) end,
    'orders', coalesce((select jsonb_agg(o.data || jsonb_build_object('no', o.no) order by o.created_at)
                          from public.sz_orders o
                         where o.rev > since
                           and (since > 0 or o.created_at > now() - interval '62 days' or o.status not in ('done','cancel'))
                           and (me.role <> 'cash' or o.branch = me.branch)), '[]'::jsonb),
    'audit', case when me.role in ('sup','admin') then coalesce((select jsonb_agg(a.data order by a.id desc) from (select * from public.sz_audit a where a.rev > since and (since > 0 or a.at > now() - interval '62 days') order by a.id desc limit 2000) a), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- ---------- write changes ----------
create or replace function public.sz_push(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sz_staff := public.sz_me(p_token);
  o jsonb; c jsonb; k text; v jsonb; s jsonb; a jsonb; cur public.sz_orders;
  out_orders jsonb := '[]'::jsonb; r public.sz_orders; nid text;
begin
  -- shared lists and settings: supervisor/admin; the per-branch "stopped items" list: anyone
  for k, v in select * from jsonb_each(coalesce(p->'docs', '{}'::jsonb)) loop
    if k not in ('settings','branches','areas','drivers','menu','off') then raise exception 'bad_doc'; end if;
    if k <> 'off' and me.role not in ('sup','admin') then raise exception 'forbidden'; end if;
    if k = 'off' and me.role = 'cash' then
      -- a cashier may only change their own branch's entry
      v := coalesce((select d.data from public.sz_docs d where d.key = 'off'), '{}'::jsonb) || jsonb_build_object(me.branch, coalesce(v->me.branch, '{}'::jsonb));
    end if;
    insert into public.sz_docs as d (key, data) values (k, v)
      on conflict (key) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for c in select x from jsonb_array_elements(coalesce(p->'customers', '[]'::jsonb)) t(x) loop
    if me.role = 'cash' then raise exception 'forbidden'; end if;
    insert into public.sz_customers as cu (phone, data) values (c->>'phone', c)
      on conflict (phone) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for o in select x from jsonb_array_elements(coalesce(p->'orders', '[]'::jsonb)) t(x) loop
    nid := o->>'id';
    select * into cur from public.sz_orders where id = nid;
    if me.role = 'cash' and (o->>'branch' is distinct from me.branch or (cur.id is not null and cur.branch is distinct from me.branch)) then raise exception 'forbidden'; end if;
    if cur.id is null then
      insert into public.sz_orders (id, branch, status, src, data, created_at)
      values (nid, o->>'branch', o->>'status', o->>'src', o - 'no', coalesce(to_timestamp((o->>'at')::double precision / 1000), now()))
      returning * into r;
    else
      update public.sz_orders set branch = o->>'branch', status = o->>'status', data = o - 'no', rev = nextval('public.sz_rev'), updated_at = now()
       where id = nid returning * into r;
    end if;
    out_orders := out_orders || jsonb_build_object('id', r.id, 'no', r.no);
  end loop;

  for s in select x from jsonb_array_elements(coalesce(p->'staff', '[]'::jsonb)) t(x) loop
    if me.role <> 'admin' then raise exception 'forbidden'; end if;
    if s->>'pin' is not null then
      if s->>'pin' !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
      if exists (select 1 from public.sz_staff st where st.id <> s->>'id' and st.pin_hash = extensions.crypt(s->>'pin', st.pin_hash)) then raise exception 'pin_taken'; end if;
    end if;
    if s->>'id' = me.id and (s->>'role' <> 'admin' or coalesce((s->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
    insert into public.sz_staff as st (id, name, role, branch, off, pin_hash)
    values (s->>'id', s->>'n', s->>'role', nullif(s->>'branch', ''), coalesce((s->>'off')::boolean, false),
            extensions.crypt(coalesce(s->>'pin', gen_random_uuid()::text), extensions.gen_salt('bf', 8)))
    on conflict (id) do update set name = excluded.name, role = excluded.role, branch = excluded.branch, off = excluded.off,
      pin_hash = case when s->>'pin' is not null then excluded.pin_hash else st.pin_hash end,
      rev = nextval('public.sz_rev'), updated_at = now();
    if coalesce((s->>'off')::boolean, false) then delete from public.sz_sessions where staff_id = s->>'id'; end if;
  end loop;

  for a in select x from jsonb_array_elements(coalesce(p->'audit', '[]'::jsonb)) t(x) loop
    insert into public.sz_audit (data) values (a || jsonb_build_object('pushedBy', me.id));
  end loop;

  return jsonb_build_object('orders', out_orders, 'rev', (select last_value from public.sz_rev));
end $$;

-- ---------- an order from the public website ----------
create or replace function public.sz_web_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  menu jsonb := (select d.data from public.sz_docs d where d.key = 'menu');
  ln jsonb; it jsonb; cat jsonb; v int; q int; price numeric; lines jsonb := '[]'::jsonb; tot numeric := 0;
  v_name text := btrim(coalesce(p->>'name', ''));
  v_phone text := regexp_replace(translate(coalesce(p->>'phone', ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '[^0-9]', '', 'g');
  v_kind text := coalesce(p->>'kind', 'delivery');
  v_addr text := nullif(btrim(coalesce(p->>'address', '')), '');
  v_branch text := nullif(btrim(coalesce(p->>'branch', '')), '');
  nid text := replace(gen_random_uuid()::text, '-', '');
  r public.sz_orders;
begin
  if menu is null then raise exception 'no_menu'; end if;
  if v_phone like '20%' and length(v_phone) = 12 then v_phone := '0' || substr(v_phone, 3); end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'bad_name'; end if;
  if v_phone !~ '^01[0125][0-9]{8}$' then raise exception 'bad_phone'; end if;
  if v_kind not in ('delivery','pickup') then raise exception 'bad_kind'; end if;
  if v_kind = 'delivery' and (v_addr is null or char_length(v_addr) not between 6 and 300) then raise exception 'bad_address'; end if;
  if (select count(*) from public.sz_orders o where o.src = 'web' and o.data->'cust'->>'phone' = v_phone and o.created_at > now() - interval '30 minutes') >= 3 then raise exception 'too_many'; end if;
  if (select count(*) from public.sz_orders o where o.src = 'web' and o.created_at > now() - interval '1 minute') >= 30 then raise exception 'busy'; end if;
  if jsonb_typeof(p->'lines') is distinct from 'array' or jsonb_array_length(p->'lines') not between 1 and 40 then raise exception 'bad_lines'; end if;
  for ln in select x from jsonb_array_elements(p->'lines') t(x) loop
    q := case when (ln->>'q') ~ '^[0-9]{1,2}$' then (ln->>'q')::int else 0 end;
    v := case when (ln->>'k') ~ '^[0-9]$' then (ln->>'k')::int else 0 end;
    if q < 1 then raise exception 'bad_line'; end if;
    it := null; cat := null;
    select cc, ii into cat, it from jsonb_array_elements(menu->'cats') cc, jsonb_array_elements(cc->'items') ii where ii->>'id' = ln->>'id' limit 1;
    if it is null or coalesce((it->>'off')::boolean, false) then raise exception 'unavailable'; end if;
    price := case when jsonb_typeof(it->'p'->v) = 'number' then (it->'p'->>v)::numeric end;
    if price is null or price <= 0 then raise exception 'bad_option'; end if;
    lines := lines || jsonb_build_object('id', it->>'id', 'n', it->>'n', 'l', case when (select count(*) from jsonb_array_elements(it->'p') e where (e)::text::numeric > 0) > 1 then coalesce(cat->'vl'->>v, '') else '' end, 'p', price, 'q', q, 'note', left(coalesce(ln->>'note', ''), 100));
    tot := tot + price * q;
  end loop;
  insert into public.sz_orders (id, branch, status, src, data)
  values (nid, case when v_kind = 'pickup' then v_branch end, 'web', 'web', jsonb_build_object(
    'id', nid, 'at', floor(extract(epoch from now()) * 1000), 'src', 'web', 'type', v_kind, 'branch', case when v_kind = 'pickup' then v_branch end,
    'area', null, 'addr', case when v_kind = 'delivery' then v_addr end, 'fee', 0,
    'cust', jsonb_build_object('phone', v_phone, 'n', v_name), 'lines', lines,
    'notes', left(coalesce(p->>'notes', ''), 300), 'status', 'web', 'times', jsonb_build_object('web', floor(extract(epoch from now()) * 1000)),
    'by', null, 'log', jsonb_build_array(jsonb_build_object('at', floor(extract(epoch from now()) * 1000), 'by', null, 'txt', 'وصل من الموقع'))))
  returning * into r;
  return jsonb_build_object('no', r.no, 'total', tot);
end $$;

-- ---------- who may call what ----------
revoke all on function public.sz_me(uuid), public.sz_staff_json(public.sz_staff), public.sz_login(text), public.sz_logout(uuid),
  public.sz_check_sup(uuid, text), public.sz_pull(uuid, bigint), public.sz_push(uuid, jsonb), public.sz_web_order(jsonb) from public, anon, authenticated;
grant execute on function public.sz_login(text), public.sz_logout(uuid), public.sz_check_sup(uuid, text),
  public.sz_pull(uuid, bigint), public.sz_push(uuid, jsonb), public.sz_web_order(jsonb) to anon, authenticated;

-- tables are reached only through the functions above
revoke all on public.sz_staff, public.sz_sessions, public.sz_login_fail, public.sz_docs, public.sz_customers, public.sz_orders, public.sz_audit from anon, authenticated;

-- ================= update 2: branch location lock =================
-- Shrimp Zone update 2: a branch cashier may log in only from the branch's location (when the admin turns it on).
-- Branch location lives in sz_docs 'branches' (lat, lng, r = allowed radius in meters); the switch is settings.geoLock.

create or replace function public.sz_dist_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8) returns float8
language sql immutable set search_path = '' as $$
  select 6371000 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

create or replace function public.sz_geo_on() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(((select d.data from public.sz_docs d where d.key = 'settings')->>'geoLock')::boolean, false)
$$;

-- with the lock on, a cashier's session lasts one shift (16 hours), so a device taken away from the branch logs out
create or replace function public.sz_me(p_token uuid) returns public.sz_staff
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; started timestamptz;
begin
  select st.* into s from public.sz_sessions se join public.sz_staff st on st.id = se.staff_id
   where se.token = p_token and not st.off and se.last_seen > now() - interval '30 days';
  select se.created_at into started from public.sz_sessions se where se.token = p_token;
  if s.id is null then raise exception 'no_session' using errcode = '28000'; end if;
  if s.role = 'cash' and started < now() - interval '16 hours' and public.sz_geo_on() then
    delete from public.sz_sessions where token = p_token;
    raise exception 'no_session' using errcode = '28000';
  end if;
  update public.sz_sessions set last_seen = now() where token = p_token and last_seen < now() - interval '5 minutes';
  return s;
end $$;

drop function if exists public.sz_login(text);
create or replace function public.sz_login(p_pin text, p_lat float8 default null, p_lng float8 default null, p_acc float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; t uuid; b jsonb; d float8;
begin
  if (select count(*) from public.sz_login_fail where at > now() - interval '1 minute') >= 20 then raise exception 'too_many'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
  select * into s from public.sz_staff st where not st.off and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then
    insert into public.sz_login_fail default values;
    delete from public.sz_login_fail where at < now() - interval '1 hour';
    raise exception 'bad_pin';
  end if;
  if s.role = 'cash' and public.sz_geo_on() then
    select x into b from jsonb_array_elements(coalesce((select d2.data from public.sz_docs d2 where d2.key = 'branches'), '[]'::jsonb)) x where x->>'id' = s.branch limit 1;
    if b is null or jsonb_typeof(b->'lat') is distinct from 'number' or jsonb_typeof(b->'lng') is distinct from 'number' then raise exception 'branch_no_location'; end if;
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'need_location'; end if;
    d := public.sz_dist_m(p_lat, p_lng, (b->>'lat')::float8, (b->>'lng')::float8);
    if d > coalesce((b->>'r')::float8, 150) + least(greatest(coalesce(p_acc, 0), 0), 300) then
      raise exception 'far' using detail = round(d)::text;
    end if;
  end if;
  insert into public.sz_sessions (staff_id) values (s.id) returning token into t;
  delete from public.sz_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t, 'me', public.sz_staff_json(s));
end $$;

revoke all on function public.sz_dist_m(float8, float8, float8, float8), public.sz_geo_on(), public.sz_me(uuid),
  public.sz_login(text, float8, float8, float8) from public, anon, authenticated;
grant execute on function public.sz_login(text, float8, float8, float8) to anon, authenticated;

-- ================= update 3: website reads the menu =================
-- Shrimp Zone update 3: the restaurant's website reads the menu from the system,
-- so prices and availability on the site are the ones the call center works with.
create or replace function public.sz_web_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', coalesce((
    select jsonb_agg(jsonb_build_object('id', c->'id', 'n', c->'n', 'vl', coalesce(c->'vl', '[]'::jsonb), 'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', i->'id', 'n', i->'n', 'p', i->'p', 'd', i->'d', 'off', i->'off'))) from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) i
    ), '[]'::jsonb)))
    from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'menu')->'cats', '[]'::jsonb)) c
  ), '[]'::jsonb))
$$;
revoke all on function public.sz_web_menu() from public, anon, authenticated;
grant execute on function public.sz_web_menu() to anon, authenticated;

-- ================= update 4: kitchen screen =================
-- Shrimp Zone update 4: a kitchen user per branch (role 'kitch') with its own kitchen screen.
-- It sees only its branch's orders and may only move them between new, preparing and ready.
alter table public.sz_staff drop constraint if exists sz_staff_role_check;
alter table public.sz_staff add constraint sz_staff_role_check check (role in ('admin','sup','call','cash','kitch'));

create or replace function public.sz_pull(p_token uuid, p_since bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sz_staff := public.sz_me(p_token); since bigint := coalesce(p_since, 0);
begin
  return jsonb_build_object(
    'rev', (select last_value from public.sz_rev),
    'me', public.sz_staff_json(me),
    'docs', coalesce((select jsonb_object_agg(d.key, d.data) from public.sz_docs d where d.rev > since), '{}'::jsonb),
    'staff', coalesce((select jsonb_agg(public.sz_staff_json(s)) from public.sz_staff s where s.rev > since), '[]'::jsonb),
    'customers', case when me.role in ('cash','kitch') then '[]'::jsonb else coalesce((select jsonb_agg(c.data) from public.sz_customers c where c.rev > since), '[]'::jsonb) end,
    'orders', coalesce((select jsonb_agg(o.data || jsonb_build_object('no', o.no) order by o.created_at)
                          from public.sz_orders o
                         where o.rev > since
                           and (since > 0 or o.created_at > now() - interval '62 days' or o.status not in ('done','cancel'))
                           and (me.role not in ('cash','kitch') or o.branch = me.branch)), '[]'::jsonb),
    'audit', case when me.role in ('sup','admin') then coalesce((select jsonb_agg(a.data order by a.id desc) from (select * from public.sz_audit a where a.rev > since and (since > 0 or a.at > now() - interval '62 days') order by a.id desc limit 2000) a), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

create or replace function public.sz_push(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sz_staff := public.sz_me(p_token);
  o jsonb; c jsonb; k text; v jsonb; s jsonb; a jsonb; cur public.sz_orders;
  out_orders jsonb := '[]'::jsonb; r public.sz_orders; nid text;
begin
  -- shared lists and settings: supervisor/admin; the per-branch "stopped items" list: anyone
  for k, v in select * from jsonb_each(coalesce(p->'docs', '{}'::jsonb)) loop
    if k not in ('settings','branches','areas','drivers','menu','off') then raise exception 'bad_doc'; end if;
    if k <> 'off' and me.role not in ('sup','admin') then raise exception 'forbidden'; end if;
    if k = 'off' and me.role in ('cash','kitch') then
      -- a cashier may only change their own branch's entry
      v := coalesce((select d.data from public.sz_docs d where d.key = 'off'), '{}'::jsonb) || jsonb_build_object(me.branch, coalesce(v->me.branch, '{}'::jsonb));
    end if;
    insert into public.sz_docs as d (key, data) values (k, v)
      on conflict (key) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for c in select x from jsonb_array_elements(coalesce(p->'customers', '[]'::jsonb)) t(x) loop
    if me.role in ('cash','kitch') then raise exception 'forbidden'; end if;
    insert into public.sz_customers as cu (phone, data) values (c->>'phone', c)
      on conflict (phone) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for o in select x from jsonb_array_elements(coalesce(p->'orders', '[]'::jsonb)) t(x) loop
    nid := o->>'id';
    select * into cur from public.sz_orders where id = nid;
    -- the kitchen only moves its own branch's existing orders between new, preparing and ready
    if me.role = 'kitch' and (cur.id is null or cur.status not in ('new','prep','ready') or o->>'status' not in ('new','prep','ready')) then raise exception 'forbidden'; end if;
    if me.role in ('cash','kitch') and (o->>'branch' is distinct from me.branch or (cur.id is not null and cur.branch is distinct from me.branch)) then raise exception 'forbidden'; end if;
    if cur.id is null then
      insert into public.sz_orders (id, branch, status, src, data, created_at)
      values (nid, o->>'branch', o->>'status', o->>'src', o - 'no', coalesce(to_timestamp((o->>'at')::double precision / 1000), now()))
      returning * into r;
    else
      update public.sz_orders set branch = o->>'branch', status = o->>'status', data = o - 'no', rev = nextval('public.sz_rev'), updated_at = now()
       where id = nid returning * into r;
    end if;
    out_orders := out_orders || jsonb_build_object('id', r.id, 'no', r.no);
  end loop;

  for s in select x from jsonb_array_elements(coalesce(p->'staff', '[]'::jsonb)) t(x) loop
    if me.role <> 'admin' then raise exception 'forbidden'; end if;
    if s->>'pin' is not null then
      if s->>'pin' !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
      if exists (select 1 from public.sz_staff st where st.id <> s->>'id' and st.pin_hash = extensions.crypt(s->>'pin', st.pin_hash)) then raise exception 'pin_taken'; end if;
    end if;
    if s->>'id' = me.id and (s->>'role' <> 'admin' or coalesce((s->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
    insert into public.sz_staff as st (id, name, role, branch, off, pin_hash)
    values (s->>'id', s->>'n', s->>'role', nullif(s->>'branch', ''), coalesce((s->>'off')::boolean, false),
            extensions.crypt(coalesce(s->>'pin', gen_random_uuid()::text), extensions.gen_salt('bf', 8)))
    on conflict (id) do update set name = excluded.name, role = excluded.role, branch = excluded.branch, off = excluded.off,
      pin_hash = case when s->>'pin' is not null then excluded.pin_hash else st.pin_hash end,
      rev = nextval('public.sz_rev'), updated_at = now();
    if coalesce((s->>'off')::boolean, false) then delete from public.sz_sessions where staff_id = s->>'id'; end if;
  end loop;

  for a in select x from jsonb_array_elements(coalesce(p->'audit', '[]'::jsonb)) t(x) loop
    insert into public.sz_audit (data) values (a || jsonb_build_object('pushedBy', me.id));
  end loop;

  return jsonb_build_object('orders', out_orders, 'rev', (select last_value from public.sz_rev));
end $$;

create or replace function public.sz_me(p_token uuid) returns public.sz_staff
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; started timestamptz;
begin
  select st.* into s from public.sz_sessions se join public.sz_staff st on st.id = se.staff_id
   where se.token = p_token and not st.off and se.last_seen > now() - interval '30 days';
  select se.created_at into started from public.sz_sessions se where se.token = p_token;
  if s.id is null then raise exception 'no_session' using errcode = '28000'; end if;
  if s.role in ('cash','kitch') and started < now() - interval '16 hours' and public.sz_geo_on() then
    delete from public.sz_sessions where token = p_token;
    raise exception 'no_session' using errcode = '28000';
  end if;
  update public.sz_sessions set last_seen = now() where token = p_token and last_seen < now() - interval '5 minutes';
  return s;
end $$;

create or replace function public.sz_login(p_pin text, p_lat float8 default null, p_lng float8 default null, p_acc float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; t uuid; b jsonb; d float8;
begin
  if (select count(*) from public.sz_login_fail where at > now() - interval '1 minute') >= 20 then raise exception 'too_many'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
  select * into s from public.sz_staff st where not st.off and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then
    insert into public.sz_login_fail default values;
    delete from public.sz_login_fail where at < now() - interval '1 hour';
    raise exception 'bad_pin';
  end if;
  if s.role in ('cash','kitch') and public.sz_geo_on() then
    select x into b from jsonb_array_elements(coalesce((select d2.data from public.sz_docs d2 where d2.key = 'branches'), '[]'::jsonb)) x where x->>'id' = s.branch limit 1;
    if b is null or jsonb_typeof(b->'lat') is distinct from 'number' or jsonb_typeof(b->'lng') is distinct from 'number' then raise exception 'branch_no_location'; end if;
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'need_location'; end if;
    d := public.sz_dist_m(p_lat, p_lng, (b->>'lat')::float8, (b->>'lng')::float8);
    if d > coalesce((b->>'r')::float8, 150) + least(greatest(coalesce(p_acc, 0), 0), 300) then
      raise exception 'far' using detail = round(d)::text;
    end if;
  end if;
  insert into public.sz_sessions (staff_id) values (s.id) returning token into t;
  delete from public.sz_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t, 'me', public.sz_staff_json(s));
end $$;

-- ================= update 5: cashier shifts =================
-- Shrimp Zone update 5: cashier shifts (opening cash, drawer moves, count at close, difference per payment method).
create table if not exists public.sz_shifts (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{4,40}$'),
  branch text,
  staff_id text not null,
  closed boolean not null default false,
  data jsonb not null,
  created_at timestamptz not null default now(),
  rev bigint not null default nextval('public.sz_rev'),
  updated_at timestamptz not null default now()
);
create index if not exists sz_shifts_rev on public.sz_shifts (rev);
alter table public.sz_shifts enable row level security;
revoke all on public.sz_shifts from anon, authenticated;

create or replace function public.sz_pull(p_token uuid, p_since bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sz_staff := public.sz_me(p_token); since bigint := coalesce(p_since, 0);
begin
  return jsonb_build_object(
    'rev', (select last_value from public.sz_rev),
    'me', public.sz_staff_json(me),
    'docs', coalesce((select jsonb_object_agg(d.key, d.data) from public.sz_docs d where d.rev > since), '{}'::jsonb),
    'staff', coalesce((select jsonb_agg(public.sz_staff_json(s)) from public.sz_staff s where s.rev > since), '[]'::jsonb),
    'customers', case when me.role in ('cash','kitch') then '[]'::jsonb else coalesce((select jsonb_agg(c.data) from public.sz_customers c where c.rev > since), '[]'::jsonb) end,
    'orders', coalesce((select jsonb_agg(o.data || jsonb_build_object('no', o.no) order by o.created_at)
                          from public.sz_orders o
                         where o.rev > since
                           and (since > 0 or o.created_at > now() - interval '62 days' or o.status not in ('done','cancel'))
                           and (me.role not in ('cash','kitch') or o.branch = me.branch)), '[]'::jsonb),
    'shifts', case when me.role in ('cash','sup','admin') then coalesce((select jsonb_agg(x.data order by x.created_at)
                          from public.sz_shifts x
                         where x.rev > since
                           and (since > 0 or x.created_at > now() - interval '62 days' or not x.closed)
                           and (me.role <> 'cash' or x.branch = me.branch)), '[]'::jsonb) else '[]'::jsonb end,
    'audit', case when me.role in ('sup','admin') then coalesce((select jsonb_agg(a.data order by a.id desc) from (select * from public.sz_audit a where a.rev > since and (since > 0 or a.at > now() - interval '62 days') order by a.id desc limit 2000) a), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

create or replace function public.sz_push(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sz_staff := public.sz_me(p_token);
  o jsonb; c jsonb; k text; v jsonb; s jsonb; a jsonb; cur public.sz_orders; sh jsonb; cs public.sz_shifts;
  out_orders jsonb := '[]'::jsonb; r public.sz_orders; nid text;
begin
  -- shared lists and settings: supervisor/admin; the per-branch "stopped items" list: anyone
  for k, v in select * from jsonb_each(coalesce(p->'docs', '{}'::jsonb)) loop
    if k not in ('settings','branches','areas','drivers','menu','off') then raise exception 'bad_doc'; end if;
    if k <> 'off' and me.role not in ('sup','admin') then raise exception 'forbidden'; end if;
    if k = 'off' and me.role in ('cash','kitch') then
      -- a cashier may only change their own branch's entry
      v := coalesce((select d.data from public.sz_docs d where d.key = 'off'), '{}'::jsonb) || jsonb_build_object(me.branch, coalesce(v->me.branch, '{}'::jsonb));
    end if;
    insert into public.sz_docs as d (key, data) values (k, v)
      on conflict (key) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for c in select x from jsonb_array_elements(coalesce(p->'customers', '[]'::jsonb)) t(x) loop
    if me.role in ('cash','kitch') then raise exception 'forbidden'; end if;
    insert into public.sz_customers as cu (phone, data) values (c->>'phone', c)
      on conflict (phone) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for o in select x from jsonb_array_elements(coalesce(p->'orders', '[]'::jsonb)) t(x) loop
    nid := o->>'id';
    select * into cur from public.sz_orders where id = nid;
    -- the kitchen only moves its own branch's existing orders between new, preparing and ready
    if me.role = 'kitch' and (cur.id is null or cur.status not in ('new','prep','ready') or o->>'status' not in ('new','prep','ready')) then raise exception 'forbidden'; end if;
    if me.role in ('cash','kitch') and (o->>'branch' is distinct from me.branch or (cur.id is not null and cur.branch is distinct from me.branch)) then raise exception 'forbidden'; end if;
    if cur.id is null then
      insert into public.sz_orders (id, branch, status, src, data, created_at)
      values (nid, o->>'branch', o->>'status', o->>'src', o - 'no', coalesce(to_timestamp((o->>'at')::double precision / 1000), now()))
      returning * into r;
    else
      update public.sz_orders set branch = o->>'branch', status = o->>'status', data = o - 'no', rev = nextval('public.sz_rev'), updated_at = now()
       where id = nid returning * into r;
    end if;
    out_orders := out_orders || jsonb_build_object('id', r.id, 'no', r.no);
  end loop;

  for s in select x from jsonb_array_elements(coalesce(p->'staff', '[]'::jsonb)) t(x) loop
    if me.role <> 'admin' then raise exception 'forbidden'; end if;
    if s->>'pin' is not null then
      if s->>'pin' !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
      if exists (select 1 from public.sz_staff st where st.id <> s->>'id' and st.pin_hash = extensions.crypt(s->>'pin', st.pin_hash)) then raise exception 'pin_taken'; end if;
    end if;
    if s->>'id' = me.id and (s->>'role' <> 'admin' or coalesce((s->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
    insert into public.sz_staff as st (id, name, role, branch, off, pin_hash)
    values (s->>'id', s->>'n', s->>'role', nullif(s->>'branch', ''), coalesce((s->>'off')::boolean, false),
            extensions.crypt(coalesce(s->>'pin', gen_random_uuid()::text), extensions.gen_salt('bf', 8)))
    on conflict (id) do update set name = excluded.name, role = excluded.role, branch = excluded.branch, off = excluded.off,
      pin_hash = case when s->>'pin' is not null then excluded.pin_hash else st.pin_hash end,
      rev = nextval('public.sz_rev'), updated_at = now();
    if coalesce((s->>'off')::boolean, false) then delete from public.sz_sessions where staff_id = s->>'id'; end if;
  end loop;

  -- cashier shifts: a cashier writes only their own shift in their branch, and not after it is closed
  for sh in select x from jsonb_array_elements(coalesce(p->'shifts', '[]'::jsonb)) t(x) loop
    if me.role not in ('cash','sup','admin') then raise exception 'forbidden'; end if;
    if coalesce(sh->>'id', '') !~ '^[A-Za-z0-9_-]{4,40}$' then raise exception 'bad_shift'; end if;
    select * into cs from public.sz_shifts where id = sh->>'id';
    if me.role = 'cash' and (sh->>'by' is distinct from me.id or sh->>'branch' is distinct from me.branch
        or (cs.id is not null and (cs.closed or cs.staff_id <> me.id))) then raise exception 'forbidden'; end if;
    if me.role in ('sup','admin') and cs.id is null and sh->>'by' is distinct from me.id then raise exception 'forbidden'; end if;
    insert into public.sz_shifts as x (id, branch, staff_id, closed, data) values (sh->>'id', nullif(sh->>'branch', ''), sh->>'by', coalesce((sh->>'closed')::boolean, false), sh)
      on conflict (id) do update set data = excluded.data, closed = excluded.closed, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for a in select x from jsonb_array_elements(coalesce(p->'audit', '[]'::jsonb)) t(x) loop
    insert into public.sz_audit (data) values (a || jsonb_build_object('pushedBy', me.id));
  end loop;

  return jsonb_build_object('orders', out_orders, 'rev', (select last_value from public.sz_rev));
end $$;
-- ================= update 6: dish photos =================
-- Shrimp Zone update 6: a photo per menu item, uploaded from the POS menu editor and shown on the website.
-- Photos live in sz_photos; GET /rest/v1/rpc/sz_photo?id=<item id>&v=<version> returns the image itself.
do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = '*/*') then
    create domain public."*/*" as bytea;  -- lets PostgREST answer an image request with raw bytes
  end if;
end $$;
create table if not exists public.sz_photos (
  id text primary key check (id ~ '^[A-Za-z0-9:_-]{1,80}$'),
  mime text not null check (mime in ('image/webp','image/jpeg','image/png')),
  data bytea not null,
  v text not null,
  updated_at timestamptz not null default now()
);
alter table public.sz_photos enable row level security;
revoke all on public.sz_photos from anon, authenticated;

create or replace function public.sz_photo_put(p_token uuid, p_id text, p_data text default null, p_mime text default 'image/webp') returns text
language plpgsql security definer set search_path = '' as $$
declare me public.sz_staff := public.sz_me(p_token); b bytea; nv text;
begin
  if me.role not in ('sup','admin') then raise exception 'forbidden'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9:_-]{1,80}$' then raise exception 'bad_id'; end if;
  if p_data is null then delete from public.sz_photos where id = p_id; return null; end if;
  if p_mime not in ('image/webp','image/jpeg','image/png') then raise exception 'bad_mime'; end if;
  b := decode(p_data, 'base64');
  if length(b) > 700000 then raise exception 'too_big'; end if;
  nv := left(replace(gen_random_uuid()::text, '-', ''), 10);
  insert into public.sz_photos as x (id, mime, data, v) values (p_id, p_mime, b, nv)
    on conflict (id) do update set mime = excluded.mime, data = excluded.data, v = excluded.v, updated_at = now();
  return nv;
end $$;

create or replace function public.sz_photo(id text, v text default '') returns public."*/*"
language plpgsql stable security definer set search_path = '' as $$
declare r public.sz_photos;
begin
  select * into r from public.sz_photos x where x.id = sz_photo.id;
  if r.id is null then raise exception 'no_photo'; end if;
  perform set_config('response.headers', json_build_array(json_build_object('Content-Type', r.mime), json_build_object('Cache-Control', 'public, max-age=31536000, immutable'))::text, true);
  return r.data;
end $$;

revoke all on function public.sz_photo_put(uuid, text, text, text), public.sz_photo(text, text) from public, anon, authenticated;
grant execute on function public.sz_photo_put(uuid, text, text, text), public.sz_photo(text, text) to anon, authenticated;
-- Shrimp Zone update 7: the website menu also gets each item's photo version (ph), so uploaded photos show on the site.
create or replace function public.sz_web_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cats', coalesce((
    select jsonb_agg(jsonb_build_object('id', c->'id', 'n', c->'n', 'vl', coalesce(c->'vl', '[]'::jsonb), 'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', i->'id', 'n', i->'n', 'p', i->'p', 'd', i->'d', 'off', i->'off', 'ph', i->'ph'))) from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) i
    ), '[]'::jsonb)))
    from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'menu')->'cats', '[]'::jsonb)) c
  ), '[]'::jsonb))
$$;
revoke all on function public.sz_web_menu() from public, anon, authenticated;
grant execute on function public.sz_web_menu() to anon, authenticated;

-- Shrimp Zone update 8: the website also gets its special band (offer or event) from settings.web, edited in the system's settings.
create or replace function public.sz_web_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ev', (select d.data->'web' from public.sz_docs d where d.key = 'settings') - 'pimg', 'cats', coalesce((
    select jsonb_agg(jsonb_build_object('id', c->'id', 'n', c->'n', 'vl', coalesce(c->'vl', '[]'::jsonb), 'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', i->'id', 'n', i->'n', 'p', i->'p', 'd', i->'d', 'off', i->'off', 'ph', i->'ph'))) from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) i
    ), '[]'::jsonb)))
    from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'menu')->'cats', '[]'::jsonb)) c
  ), '[]'::jsonb))
$$;
revoke all on function public.sz_web_menu() from public, anon, authenticated;
grant execute on function public.sz_web_menu() to anon, authenticated;

-- Shrimp Zone update 9: the website also gets each branch's photo version (branches[].ph), uploaded in the system's branches settings.
create or replace function public.sz_web_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('br', coalesce((select jsonb_agg(jsonb_build_object('id', b->'id', 'ph', b->'ph')) from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'branches'), '[]'::jsonb)) b where b ? 'ph'), '[]'::jsonb), 'ev', (select d.data->'web' from public.sz_docs d where d.key = 'settings') - 'pimg', 'cats', coalesce((
    select jsonb_agg(jsonb_build_object('id', c->'id', 'n', c->'n', 'vl', coalesce(c->'vl', '[]'::jsonb), 'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', i->'id', 'n', i->'n', 'p', i->'p', 'd', i->'d', 'off', i->'off', 'ph', i->'ph'))) from jsonb_array_elements(coalesce(c->'items', '[]'::jsonb)) i
    ), '[]'::jsonb)))
    from jsonb_array_elements(coalesce((select d.data from public.sz_docs d where d.key = 'menu')->'cats', '[]'::jsonb)) c
  ), '[]'::jsonb))
$$;
revoke all on function public.sz_web_menu() from public, anon, authenticated;
grant execute on function public.sz_web_menu() to anon, authenticated;

-- update 11: the wrong-PIN limit really works (it never did: the failure row was rolled back with the exception)
-- 10 wrong PINs from one internet address close login from that address for 10 minutes; other branches are not affected.
alter table public.sz_login_fail add column if not exists src text;
create index if not exists sz_login_fail_at on public.sz_login_fail (at);

-- the caller's address (hashed), as the API gateway reports it
create or replace function public.sz_src() returns text language sql stable set search_path = '' as $$
  select md5(coalesce(nullif(current_setting('request.headers', true), '')::jsonb->>'cf-connecting-ip', nullif(current_setting('request.headers', true), '')::jsonb->>'x-forwarded-for')) $$;

create or replace function public.sz_locked() returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.sz_login_fail f where f.at > now() - interval '10 minutes' and f.src = public.sz_src()) >= 10
      or (select count(*) from public.sz_login_fail f where f.at > now() - interval '1 minute') >= 100 $$;

-- a wrong PIN is answered with the same 400 {"message":"bad_pin"} as before, but returned instead of raised, so the count is kept
create or replace function public.sz_login(p_pin text, p_lat float8 default null, p_lng float8 default null, p_acc float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; t uuid; b jsonb; d float8;
begin
  if public.sz_locked() then raise exception 'too_many'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then raise exception 'bad_pin'; end if;
  select * into s from public.sz_staff st where not st.off and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then
    insert into public.sz_login_fail (src) values (public.sz_src());
    delete from public.sz_login_fail where at < now() - interval '1 hour';
    perform set_config('response.status', '400', true);
    return jsonb_build_object('code', 'P0001', 'message', 'bad_pin');
  end if;
  if s.role in ('cash','kitch') and public.sz_geo_on() then
    select x into b from jsonb_array_elements(coalesce((select d2.data from public.sz_docs d2 where d2.key = 'branches'), '[]'::jsonb)) x where x->>'id' = s.branch limit 1;
    if b is null or jsonb_typeof(b->'lat') is distinct from 'number' or jsonb_typeof(b->'lng') is distinct from 'number' then raise exception 'branch_no_location'; end if;
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'need_location'; end if;
    d := public.sz_dist_m(p_lat, p_lng, (b->>'lat')::float8, (b->>'lng')::float8);
    if d > coalesce((b->>'r')::float8, 150) + least(greatest(coalesce(p_acc, 0), 0), 300) then
      raise exception 'far' using detail = round(d)::text;
    end if;
  end if;
  insert into public.sz_sessions (staff_id) values (s.id) returning token into t;
  delete from public.sz_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t, 'me', public.sz_staff_json(s));
end $$;

create or replace function public.sz_check_sup(p_token uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff;
begin
  perform public.sz_me(p_token);
  if public.sz_locked() then raise exception 'too_many'; end if;
  select * into s from public.sz_staff st where not st.off and st.role in ('sup','admin') and p_pin ~ '^[0-9]{4,8}$' and st.pin_hash = extensions.crypt(p_pin, st.pin_hash) limit 1;
  if s.id is null then insert into public.sz_login_fail (src) values (public.sz_src()); return null; end if;
  return public.sz_staff_json(s);
end $$;

revoke all on function public.sz_src(), public.sz_locked() from public, anon, authenticated;

-- update 12: login with a username and a password; a wrong password locks only the employee who typed it.
-- The passwords are the PINs each employee already has, until the admin changes them (6 to 40 letters, digits or signs).
alter table public.sz_staff add column if not exists login text;
-- first usernames: the branch for its cashier, kitchen-<branch>, otherwise the role with a number (the admin can change them)
update public.sz_staff s set login = x.l, rev = nextval('public.sz_rev') from (
  select id, b || case when n > 1 or (role = 'call') then n::text else '' end as l from (
    select id, role, b, row_number() over (partition by b order by id) as n from (
      select id, role, case when role = 'cash' and branch is not null then branch when role = 'kitch' and branch is not null then 'kitchen-' || branch else role end as b from public.sz_staff where login is null) q) q2) x
 where x.id = s.id and s.login is null;
alter table public.sz_staff alter column login set default 'user-' || left(gen_random_uuid()::text, 8);
alter table public.sz_staff alter column login set not null;
create unique index if not exists sz_staff_login on public.sz_staff (login);
alter table public.sz_login_fail add column if not exists who text;

create or replace function public.sz_staff_json(s public.sz_staff) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'n', s.name, 'role', s.role, 'branch', s.branch, 'off', s.off, 'login', s.login)
$$;

-- 10 wrong passwords in 10 minutes lock this username on this internet address (50 from anywhere lock it everywhere).
-- The last two lines only stop someone hammering the page with many usernames.
create or replace function public.sz_locked_for(p_who text) returns boolean language sql stable security definer set search_path = '' as $$
  with f as (select who, src, at from public.sz_login_fail where at > now() - interval '10 minutes')
  select (select count(*) from f where who = p_who and src is not distinct from public.sz_src()) >= 10
      or (select count(*) from f where who = p_who) >= 50
      or (select count(*) from f where src = public.sz_src() and who like 'u:%') >= 100
      or (select count(*) from f where at > now() - interval '1 minute') >= 300 $$;

-- a wrong password is returned with status 400, not raised: an exception would roll the count back
create or replace function public.sz_signin(p_user text, p_pass text, p_lat float8 default null, p_lng float8 default null, p_acc float8 default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; t uuid; b jsonb; d float8; v_user text := left(lower(btrim(coalesce(p_user, ''))), 40); v_who text := 'u:' || left(lower(btrim(coalesce(p_user, ''))), 40);
begin
  if public.sz_locked_for(v_who) then raise exception 'too_many'; end if;
  select * into s from public.sz_staff st where st.login = v_user;
  -- the hash is worked out for unknown usernames too, so the answer time does not tell them apart
  if extensions.crypt(left(coalesce(p_pass, ''), 60), coalesce(s.pin_hash, '$2a$08$abcdefghijklmnopqrstuuK2Pc3w6WcVYyYy1Wc0gkZfQb0nN9rGe')) is distinct from s.pin_hash or s.id is null or s.off then
    insert into public.sz_login_fail (src, who) values (public.sz_src(), v_who);
    delete from public.sz_login_fail where at < now() - interval '1 hour';
    perform set_config('response.status', '400', true);
    return jsonb_build_object('code', 'P0001', 'message', 'bad_pin');
  end if;
  if s.role in ('cash','kitch') and public.sz_geo_on() then
    select x into b from jsonb_array_elements(coalesce((select d2.data from public.sz_docs d2 where d2.key = 'branches'), '[]'::jsonb)) x where x->>'id' = s.branch limit 1;
    if b is null or jsonb_typeof(b->'lat') is distinct from 'number' or jsonb_typeof(b->'lng') is distinct from 'number' then raise exception 'branch_no_location'; end if;
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'need_location'; end if;
    d := public.sz_dist_m(p_lat, p_lng, (b->>'lat')::float8, (b->>'lng')::float8);
    if d > coalesce((b->>'r')::float8, 150) + least(greatest(coalesce(p_acc, 0), 0), 300) then
      raise exception 'far' using detail = round(d)::text;
    end if;
  end if;
  delete from public.sz_login_fail f where f.who = v_who and f.src is not distinct from public.sz_src();
  insert into public.sz_sessions (staff_id) values (s.id) returning token into t;
  delete from public.sz_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t, 'me', public.sz_staff_json(s));
end $$;

-- supervisor approval: wrong tries lock approvals only for the employee whose screen it is
create or replace function public.sz_check_sup(p_token uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sz_staff; me public.sz_staff := public.sz_me(p_token);
begin
  if (select count(*) from public.sz_login_fail f where f.who = 'sup:' || me.id and f.at > now() - interval '10 minutes') >= 10 then raise exception 'too_many'; end if;
  select * into s from public.sz_staff st where not st.off and st.role in ('sup','admin') and st.pin_hash = extensions.crypt(left(coalesce(p_pin, ''), 60), st.pin_hash) limit 1;
  if s.id is null then insert into public.sz_login_fail (src, who) values (public.sz_src(), 'sup:' || me.id); return null; end if;
  return public.sz_staff_json(s);
end $$;

create or replace function public.sz_push(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sz_staff := public.sz_me(p_token);
  o jsonb; c jsonb; k text; v jsonb; s jsonb; a jsonb; cur public.sz_orders; sh jsonb; cs public.sz_shifts;
  out_orders jsonb := '[]'::jsonb; r public.sz_orders; nid text;
begin
  -- shared lists and settings: supervisor/admin; the per-branch "stopped items" list: anyone
  for k, v in select * from jsonb_each(coalesce(p->'docs', '{}'::jsonb)) loop
    if k not in ('settings','branches','areas','drivers','menu','off') then raise exception 'bad_doc'; end if;
    if k <> 'off' and me.role not in ('sup','admin') then raise exception 'forbidden'; end if;
    if k = 'off' and me.role in ('cash','kitch') then
      -- a cashier may only change their own branch's entry
      v := coalesce((select d.data from public.sz_docs d where d.key = 'off'), '{}'::jsonb) || jsonb_build_object(me.branch, coalesce(v->me.branch, '{}'::jsonb));
    end if;
    insert into public.sz_docs as d (key, data) values (k, v)
      on conflict (key) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for c in select x from jsonb_array_elements(coalesce(p->'customers', '[]'::jsonb)) t(x) loop
    if me.role in ('cash','kitch') then raise exception 'forbidden'; end if;
    insert into public.sz_customers as cu (phone, data) values (c->>'phone', c)
      on conflict (phone) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for o in select x from jsonb_array_elements(coalesce(p->'orders', '[]'::jsonb)) t(x) loop
    nid := o->>'id';
    select * into cur from public.sz_orders where id = nid;
    -- the kitchen only moves its own branch's existing orders between new, preparing and ready
    if me.role = 'kitch' and (cur.id is null or cur.status not in ('new','prep','ready') or o->>'status' not in ('new','prep','ready')) then raise exception 'forbidden'; end if;
    if me.role in ('cash','kitch') and (o->>'branch' is distinct from me.branch or (cur.id is not null and cur.branch is distinct from me.branch)) then raise exception 'forbidden'; end if;
    if cur.id is null then
      insert into public.sz_orders (id, branch, status, src, data, created_at)
      values (nid, o->>'branch', o->>'status', o->>'src', o - 'no', coalesce(to_timestamp((o->>'at')::double precision / 1000), now()))
      returning * into r;
    else
      update public.sz_orders set branch = o->>'branch', status = o->>'status', data = o - 'no', rev = nextval('public.sz_rev'), updated_at = now()
       where id = nid returning * into r;
    end if;
    out_orders := out_orders || jsonb_build_object('id', r.id, 'no', r.no);
  end loop;

  for s in select x from jsonb_array_elements(coalesce(p->'staff', '[]'::jsonb)) t(x) loop
    if me.role <> 'admin' then raise exception 'forbidden'; end if;
    if s->>'pin' is not null then
      if s->>'pin' !~ '^[!-~]{6,40}$' then raise exception 'bad_pin'; end if;
      if exists (select 1 from public.sz_staff st where st.id <> s->>'id' and st.pin_hash = extensions.crypt(s->>'pin', st.pin_hash)) then raise exception 'pin_taken'; end if;
    end if;
    if s->>'login' is not null then
      if s->>'login' !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then raise exception 'bad_login'; end if;
      if exists (select 1 from public.sz_staff st where st.id <> s->>'id' and st.login = s->>'login') then raise exception 'login_taken'; end if;
    end if;
    if s->>'id' = me.id and (s->>'role' <> 'admin' or coalesce((s->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
    insert into public.sz_staff as st (id, name, role, branch, off, login, pin_hash)
    values (s->>'id', s->>'n', s->>'role', nullif(s->>'branch', ''), coalesce((s->>'off')::boolean, false),
            coalesce(s->>'login', 'user-' || left(md5(s->>'id'), 8)), extensions.crypt(coalesce(s->>'pin', gen_random_uuid()::text), extensions.gen_salt('bf', 8)))
    on conflict (id) do update set name = excluded.name, role = excluded.role, branch = excluded.branch, off = excluded.off,
      login = coalesce(s->>'login', st.login),
      pin_hash = case when s->>'pin' is not null then excluded.pin_hash else st.pin_hash end,
      rev = nextval('public.sz_rev'), updated_at = now();
    if coalesce((s->>'off')::boolean, false) then delete from public.sz_sessions where staff_id = s->>'id'; end if;
  end loop;

  -- cashier shifts: a cashier writes only their own shift in their branch, and not after it is closed
  for sh in select x from jsonb_array_elements(coalesce(p->'shifts', '[]'::jsonb)) t(x) loop
    if me.role not in ('cash','sup','admin') then raise exception 'forbidden'; end if;
    if coalesce(sh->>'id', '') !~ '^[A-Za-z0-9_-]{4,40}$' then raise exception 'bad_shift'; end if;
    select * into cs from public.sz_shifts where id = sh->>'id';
    if me.role = 'cash' and (sh->>'by' is distinct from me.id or sh->>'branch' is distinct from me.branch
        or (cs.id is not null and (cs.closed or cs.staff_id <> me.id))) then raise exception 'forbidden'; end if;
    if me.role in ('sup','admin') and cs.id is null and sh->>'by' is distinct from me.id then raise exception 'forbidden'; end if;
    insert into public.sz_shifts as x (id, branch, staff_id, closed, data) values (sh->>'id', nullif(sh->>'branch', ''), sh->>'by', coalesce((sh->>'closed')::boolean, false), sh)
      on conflict (id) do update set data = excluded.data, closed = excluded.closed, rev = nextval('public.sz_rev'), updated_at = now();
  end loop;

  for a in select x from jsonb_array_elements(coalesce(p->'audit', '[]'::jsonb)) t(x) loop
    insert into public.sz_audit (data) values (a || jsonb_build_object('pushedBy', me.id));
  end loop;

  return jsonb_build_object('orders', out_orders, 'rev', (select last_value from public.sz_rev));
end $$;

revoke all on function public.sz_locked_for(text), public.sz_signin(text, text, float8, float8, float8) from public, anon, authenticated;
grant execute on function public.sz_signin(text, text, float8, float8, float8) to anon, authenticated;

-- update 13: the PIN-only login is gone; run it after the page that asks for a username is live
drop function if exists public.sz_login(text, float8, float8, float8);
drop function if exists public.sz_locked();

-- update 16 (the part that touches these tables; the functions, sz_pts included, are in 016_alerts_points_buying.sql because they use the company system's)
-- the points rules live next to the other shared lists so the branches system reads them; sz_push still refuses to write them
alter table public.sz_docs drop constraint if exists sz_docs_key_check;
alter table public.sz_docs add constraint sz_docs_key_check check (key in ('settings','branches','areas','drivers','menu','off','points'));
create index if not exists sz_orders_phone on public.sz_orders ((data->'cust'->>'phone'));
