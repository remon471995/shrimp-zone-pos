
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
