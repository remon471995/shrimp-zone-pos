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
