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
