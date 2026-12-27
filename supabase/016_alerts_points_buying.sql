-- Shrimp Zone update 16: alerts for the owner, customer points, customers who stopped ordering, what each branch needs to buy.
-- Run after 010, 014 and 015 (and again if 010 is ever run again). Safe to run more than once. Deletes nothing.

-- the points rules live next to the other shared lists so the branches system reads them; sz_push still refuses to write them
alter table public.sz_docs drop constraint if exists sz_docs_key_check;
alter table public.sz_docs add constraint sz_docs_key_check check (key in ('settings','branches','areas','drivers','menu','off','points'));
create index if not exists sz_orders_phone on public.sz_orders ((data->'cust'->>'phone'));

-- ---------- customer points ----------
-- rules: {on, val (EGP a point is worth), min (fewest points to use), rates: [{from (ms), per (EGP that earn one point, 0 = none)}]}
-- an order earns at the rate of its own time, so a new rate or a pause never changes what was already earned
create or replace function public.sc_pts(p_phone text default null) returns table (phone text, earned bigint, used bigint)
language sql stable security definer set search_path = '' as $$
  with cfg as (select coalesce((select d.data from public.sz_docs d where d.key = 'points'), '{}'::jsonb) as c, coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb) as st),
  o as (select x.data->'cust'->>'phone' as ph, x.status, x.data as d, (x.data->>'at')::numeric as at
          from public.sz_orders x where coalesce(x.data->'cust'->>'phone', '') <> '' and (p_phone is null or x.data->'cust'->>'phone' = p_phone))
  select o.ph,
    coalesce(sum(case when o.status = 'done' then (
        select case when (r->>'per')::numeric > 0 then greatest(0, floor(((public.sc_calc(o.d, cfg.st)->>'t')::numeric - case when o.d->>'type' = 'delivery' then coalesce(nullif(o.d->>'fee', '')::numeric, 0) else 0 end) / (r->>'per')::numeric)) else 0 end
          from jsonb_array_elements(coalesce(cfg.c->'rates', '[]'::jsonb)) r where (r->>'from')::numeric <= o.at order by (r->>'from')::numeric desc limit 1) end), 0)::bigint,
    coalesce(sum(case when o.status <> 'cancel' then (o.d->'disc'->>'pts')::numeric end), 0)::bigint
  from o cross join cfg group by o.ph
$$;

-- branches system: what one customer has now
create or replace function public.sz_pts(p_token uuid, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sz_staff := public.sz_me(p_token); c jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'points'), '{}'::jsonb); b bigint;
begin
  if me.role = 'kitch' then raise exception 'forbidden'; end if;
  select p.earned - p.used into b from public.sc_pts(p_phone) p;
  return jsonb_build_object('on', coalesce((c->>'on')::boolean, false), 'bal', coalesce(b, 0), 'val', coalesce((c->>'val')::numeric, 0), 'min', coalesce((c->>'min')::int, 1));
end $$;

-- company system: read the rules and what is owed to customers; only the owner writes them
create or replace function public.sc_points(p_token uuid, p jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); c jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'points'), '{}'::jsonb); n jsonb; per numeric; v numeric; m int; t numeric := floor(extract(epoch from now()) * 1000); lst jsonb;
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if p is not null then
    if me.role <> 'owner' then raise exception 'forbidden'; end if;
    per := round((p->>'per')::numeric, 2); v := round((p->>'val')::numeric, 2); m := (p->>'min')::int;
    -- a point may not give back more than half of what earned it
    if per is null or per < 1 or per > 10000 or v is null or v < 0.01 or v > per / 2 or m is null or m < 1 or m > 100000 then raise exception 'bad_points'; end if;
    per := case when coalesce((p->>'on')::boolean, false) then per else 0 end; lst := coalesce(c->'rates', '[]'::jsonb);
    if coalesce((lst->-1->>'per')::numeric, 0) <> per then lst := lst || jsonb_build_object('from', t, 'per', per); end if;
    n := jsonb_build_object('on', coalesce((p->>'on')::boolean, false), 'val', v, 'min', m, 'per', round((p->>'per')::numeric, 2), 'rates', lst);
    insert into public.sz_docs as d (key, data) values ('points', n) on conflict (key) do update set data = excluded.data, rev = nextval('public.sz_rev'), updated_at = now();
    perform public.sc_note(me.id, 'points', 'points', c - 'rates', n - 'rates'); c := n;
  end if;
  return (c - 'rates') || (select jsonb_build_object('n', count(*) filter (where x.earned - x.used > 0), 'left', coalesce(sum(greatest(0, x.earned - x.used)), 0), 'used', coalesce(sum(x.used), 0)) from public.sc_pts() x);
end $$;

create or replace function public.sc_custs(p_token uuid, p_q text default '', p_phone text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); st jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb); v_q text := btrim(coalesce(p_q, ''));
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if p_phone is not null then
    return jsonb_build_object('c', (select c.data from public.sz_customers c where c.phone = p_phone), 'pts', (select jsonb_build_object('e', x.earned, 'u', x.used) from public.sc_pts(p_phone) x),
      'sum', (select jsonb_build_object('cnt', count(*), 't', coalesce(sum((public.sc_calc(y.data, st)->>'t')::numeric), 0)) from public.sz_orders y where y.data->'cust'->>'phone' = p_phone and y.status = 'done'), 'orders', coalesce((select jsonb_agg(jsonb_build_object('no', o.no, 'at', o.data->'at', 'b', o.branch, 'ty', o.data->'type', 'st', o.status, 't', (public.sc_calc(o.data, st)->>'t')::numeric, 'pts', o.data->'disc'->'pts',
        'lines', (select jsonb_agg(jsonb_build_object('n', l->'n', 'l', l->'l', 'q', l->'q')) from jsonb_array_elements(coalesce(o.data->'lines', '[]'::jsonb)) l)) order by o.created_at desc)
      from (select * from public.sz_orders x where x.data->'cust'->>'phone' = p_phone order by x.created_at desc limit 100) o), '[]'::jsonb));
  end if;
  return coalesce((select jsonb_agg(to_jsonb(z) || jsonb_build_object('pts', coalesce((select x.earned - x.used from public.sc_pts(z.phone) x), 0))) from (
    select a.phone, coalesce(max(c.data->>'n'), max(a.n)) as n, count(a.t) as cnt, coalesce(sum(a.t), 0) as t, max(a.at) as last
      from (select o.data->'cust'->>'phone' as phone, o.data->'cust'->>'n' as n, (o.data->>'at')::numeric as at, case when o.status = 'done' then (public.sc_calc(o.data, st)->>'t')::numeric end as t
              from public.sz_orders o where o.data->'cust'->>'phone' is not null
            union all select c.phone, c.data->>'n', null, null from public.sz_customers c) a left join public.sz_customers c on c.phone = a.phone
     where v_q = '' or position(v_q in a.phone) > 0 or position(v_q in coalesce(a.n, '')) > 0
     group by a.phone order by 4 desc, 5 desc nulls last limit 200) z), '[]'::jsonb);
end $$;

-- regular customers (two finished orders or more) whose last one is older than p_days
create or replace function public.sc_lapsed(p_token uuid, p_days int default 30) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); st jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb);
begin
  if me.role not in ('owner','acc') then raise exception 'forbidden'; end if;
  if p_days is null or p_days not between 7 and 730 then raise exception 'bad_data'; end if;
  return coalesce((select jsonb_agg(to_jsonb(z) || jsonb_build_object('pts', coalesce((select x.earned - x.used from public.sc_pts(z.phone) x), 0)) order by z.t desc) from (
    select a.phone, coalesce(max(c.data->>'n'), (array_agg(a.n order by a.at desc))[1]) as n, (array_agg(a.branch order by a.at desc))[1] as b, count(*) as cnt, sum(a.t) as t, max(a.at) as last
      from (select o.data->'cust'->>'phone' as phone, o.data->'cust'->>'n' as n, o.branch, (o.data->>'at')::numeric as at, (public.sc_calc(o.data, st)->>'t')::numeric as t from public.sz_orders o where o.status = 'done') a
      left join public.sz_customers c on c.phone = a.phone where a.phone ~ '^01[0125][0-9]{8}$'
     group by a.phone having count(*) >= 2 and to_timestamp(max(a.at)::float8 / 1000) < now() - make_interval(days => p_days) order by 5 desc limit 500) z), '[]'::jsonb);
end $$;

-- ---------- alerts: only the owner sees them, their limits and what was marked as seen ----------
create or replace function public.sc_alert_set(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); r public.sc_rec; k text;
begin
  if me.role <> 'owner' then raise exception 'forbidden'; end if;
  if jsonb_typeof(p->'rules') = 'object' then
    r.kind := 'alrt'; r.id := 'rules'; r.data := '{}'::jsonb;
    foreach k in array array['c','d','p','s'] loop
      if coalesce((p->'rules'->>k)::numeric, 0) < 1 then raise exception 'bad_data'; end if;
      r.data := r.data || jsonb_build_object(k, (p->'rules'->>k)::numeric);
    end loop;
    return public.sc_put(me, 'alert_rules', r);
  end if;
  insert into public.sc_rec (kind, id, day, who, del) select 'alrt', 'seen:' || x, public.sc_today(), me.id, not coalesce((p->>'on')::boolean, true)
    from jsonb_array_elements_text(p->'seen') x limit 500
    on conflict (kind, id) do update set del = excluded.del, day = excluded.day, rev = nextval('public.sc_rev');
  return '{"ok":true}'::jsonb;
end $$;

create or replace function public.sc_alerts(p_token uuid, p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.sc_emp := public.sc_me(p_token); st jsonb := coalesce((select d.data from public.sz_docs d where d.key = 'settings'), '{}'::jsonb); pon boolean := coalesce((select (d.data->>'on')::boolean from public.sz_docs d where d.key = 'points'), false);
  ru jsonb := '{"c":3,"d":5,"p":30,"s":50}'::jsonb || coalesce((select r.data from public.sc_rec r where r.kind = 'alrt' and r.id = 'rules'), '{}'::jsonb); f timestamptz; u timestamptz; al jsonb; pe jsonb;
begin
  if me.role <> 'owner' then raise exception 'forbidden'; end if;
  if p_from is null or p_to is null or p_to - p_from > 100 then raise exception 'bad_data'; end if;
  f := p_from::timestamp at time zone 'Africa/Cairo'; u := (p_to + 1)::timestamp at time zone 'Africa/Cairo';
  with ev as materialized (   -- one line per order and kind: who was signed in, who approved, what the order was worth
    select distinct on (e.k, e.oid) e.k, e.oid, e.who, e.ap, e.at, (to_timestamp(e.at / 1000) at time zone 'Africa/Cairo')::date as day, o.branch as b, o.no, o.data as d, public.sc_calc(o.data, st) as c
      from (select case a.data->>'action' when 'إلغاء أوردر' then 'cancel' when 'خصم' then 'disc' when 'شيل الضرايب' then 'tax' when 'شيل الخدمة' then 'svc' end as k, a.data->>'oid' as oid, coalesce(a.data->>'pushedBy', a.data->>'user') as who, a.data->>'user' as ap, (a.data->>'at')::float8 as at
              from public.sz_audit a where a.at >= f - interval '1 day' and a.at < u + interval '3 days' and a.data->>'action' in ('إلغاء أوردر','خصم','شيل الضرايب','شيل الخدمة')) e
      join public.sz_orders o on o.id = e.oid
     where to_timestamp(e.at / 1000) >= f and to_timestamp(e.at / 1000) < u
       and case e.k when 'cancel' then o.status = 'cancel' when 'disc' then jsonb_typeof(o.data->'disc') = 'object' and not (o.data->'disc') ? 'pts' when 'tax' then jsonb_typeof(o.data->'noTax') = 'object' else jsonb_typeof(o.data->'noService') = 'object' end
     order by e.k, e.oid, e.at desc),
  x as (select ev.*, jsonb_build_object('no', ev.no, 'b', ev.b, 'at', ev.at, 'ap', ev.ap, 'k', ev.k, 't', ev.c->'t', 'disc', ev.c->'disc', 'why', case ev.k when 'cancel' then ev.d->'cancel'->>'reason' when 'disc' then ev.d->'disc'->>'reason' end) as j,
          case when ev.k = 'disc' then (ev.c->>'disc')::numeric / nullif((select sum((l->>'p')::numeric * (l->>'q')::numeric) from jsonb_array_elements(coalesce(ev.d->'lines', '[]'::jsonb)) l), 0) * 100 end as pc from ev),
  sh as (select s.id, s.staff_id as who, s.branch as b, (to_timestamp((s.data->>'closeAt')::float8 / 1000) at time zone 'Africa/Cairo')::date as day, (s.data->>'closeAt')::float8 as at, s.data->'diff' as df, (select coalesce(sum(v::numeric), 0) from jsonb_each_text(coalesce(s.data->'diff', '{}'::jsonb)) q(k, v)) as v
           from public.sz_shifts s where s.closed and to_timestamp((s.data->>'closeAt')::float8 / 1000) >= f and to_timestamp((s.data->>'closeAt')::float8 / 1000) < u),
  a as (
    select 'cancel' as t, x.who, x.day, count(*)::numeric as n, sum((x.c->>'t')::numeric) as v, max(x.at) as at, min(x.b) as b, jsonb_agg(x.j order by x.at) as ev, 'cancel:' || x.who || ':' || x.day || ':' || count(*) as id from x where x.k = 'cancel' group by x.who, x.day having count(*) >= (ru->>'c')::numeric
    union all select 'late', x.who, x.day, 1, (x.c->>'t')::numeric, x.at, x.b, jsonb_build_array(x.j), 'late:' || x.oid from x where x.k = 'cancel' and (x.d->'times' ? 'ready' or x.d->'times' ? 'out')
    union all select 'disc', x.who, x.day, count(distinct x.oid), sum((x.c->>'disc')::numeric) filter (where x.k = 'disc'), max(x.at), min(x.b), jsonb_agg(x.j order by x.at), 'disc:' || x.who || ':' || x.day || ':' || count(distinct x.oid) from x where x.k <> 'cancel' group by x.who, x.day having count(distinct x.oid) >= (ru->>'d')::numeric
    union all select 'big', x.who, x.day, round(x.pc), (x.c->>'disc')::numeric, x.at, x.b, jsonb_build_array(x.j), 'big:' || x.oid || ':' || round(x.pc) from x where x.pc >= (ru->>'p')::numeric
    union all select case when sh.v < 0 then 'short' else 'over' end, sh.who, sh.day, 1, abs(sh.v), sh.at, sh.b, jsonb_build_array(jsonb_build_object('df', sh.df, 'at', sh.at, 'b', sh.b)), 'shift:' || sh.id from sh where abs(sh.v) >= (ru->>'s')::numeric
    union all select 'phone', y.who, y.day, count(*), sum(y.t), max(y.at), min(y.b), jsonb_agg(jsonb_build_object('no', y.no, 'b', y.b, 'at', y.at, 't', y.t, 'ph', y.ph) order by y.at), 'phone:' || y.who || ':' || y.ph || ':' || y.day || ':' || count(*)
      from (select o.data->>'by' as who, o.data->'cust'->>'phone' as ph, (to_timestamp((o.data->>'at')::float8 / 1000) at time zone 'Africa/Cairo')::date as day, (o.data->>'at')::float8 as at, o.branch as b, o.no, (public.sc_calc(o.data, st)->>'t')::numeric as t
              from public.sz_orders o where pon and o.status = 'done' and coalesce(o.data->'cust'->>'phone', '') <> '' and to_timestamp((o.data->>'at')::float8 / 1000) >= f and to_timestamp((o.data->>'at')::float8 / 1000) < u) y
     where y.who is not null group by y.who, y.ph, y.day having count(*) >= 4
    union all select 'neg', null, p_to, p.used - p.earned, null, extract(epoch from u) * 1000, null, jsonb_build_array(jsonb_build_object('ph', p.phone)), 'neg:' || p.phone || ':' || (p.used - p.earned) from public.sc_pts() p where pon and p.used > p.earned),
  w as (select z.who, sum(z.o) as o, sum(z.cn) as cn, sum(z.cv) as cv, sum(z.dn) as dn, sum(z.dv) as dv, sum(z.sv) as sv, sum(z.ov) as ov from (
      select o.data->>'by' as who, count(*) as o, 0::numeric as cn, 0::numeric as cv, 0::numeric as dn, 0::numeric as dv, 0::numeric as sv, 0::numeric as ov from public.sz_orders o where to_timestamp((o.data->>'at')::float8 / 1000) >= f and to_timestamp((o.data->>'at')::float8 / 1000) < u group by 1
      union all select x.who, 0, count(*) filter (where x.k = 'cancel'), coalesce(sum((x.c->>'t')::numeric) filter (where x.k = 'cancel'), 0), count(distinct x.oid) filter (where x.k <> 'cancel'), coalesce(sum((x.c->>'disc')::numeric) filter (where x.k = 'disc'), 0), 0, 0 from x group by 1
      union all select sh.who, 0, 0, 0, 0, 0, sum(least(sh.v, 0)), sum(greatest(sh.v, 0)) from sh group by 1) z where z.who is not null group by z.who)
  select coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 't', a.t, 'who', a.who, 'day', a.day, 'n', a.n, 'v', a.v, 'at', a.at, 'b', a.b, 'ev', a.ev) order by a.at desc) from (select * from a order by a.at desc limit 400) a), '[]'::jsonb),
         coalesce((select jsonb_agg(to_jsonb(w) || jsonb_build_object('n', s.name, 'role', s.role, 'b', s.branch)) from w join public.sz_staff s on s.id = w.who), '[]'::jsonb) into al, pe;
  return jsonb_build_object('rules', ru, 'al', al, 'people', pe, 'names', coalesce((select jsonb_object_agg(s.id, s.name) from public.sz_staff s), '{}'::jsonb));
end $$;

-- ---------- what each branch will use, worked out from its own sales and the dish ingredients ----------
-- last 28 finished days: per weekday and over the last 14, plus what was already sold today. Dish sales themselves are not sent.
create or replace function public.sc_demand(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); td date := public.sc_today(); f timestamptz; ob text;
begin
  if me.role not in ('owner','acc','store','chef','bm') then raise exception 'forbidden'; end if;
  f := (td - 28)::timestamp at time zone 'Africa/Cairo'; ob := case when me.role in ('owner','acc') then null else me.branch end;
  if me.role in ('bm','chef') and ob is null then raise exception 'forbidden'; end if;
  return (with o as materialized (
      select x.branch as b, x.data as d, (to_timestamp(coalesce((x.data->>'closedAt')::numeric, (x.data->>'at')::numeric)::float8 / 1000) at time zone 'Africa/Cairo')::date as day
        from public.sz_orders x where x.status = 'done' and x.updated_at >= f and (ob is null or x.branch = ob)),
    s as materialized (select o.b, o.day, l->>'id' as id, coalesce(l->>'l', '') as l, max(l->>'n') as n, sum((l->>'q')::numeric) as q from o cross join lateral jsonb_array_elements(coalesce(o.d->'lines', '[]'::jsonb)) l where o.day between td - 28 and td group by 1, 2, 3, 4),
    r as (select rc.data->>'key' as key, i->>'i' as i, (i->>'q')::numeric as q from public.sc_rec rc cross join lateral jsonb_array_elements(rc.data->'lines') i where rc.kind = 'recipe' and not rc.del),
    g as (select s.b, r.i, s.day, sum(s.q * r.q) as q from s join r on r.key = s.id || '|' || s.l group by 1, 2, 3)
    select jsonb_build_object('today', td,
      'days', coalesce((select jsonb_agg(to_jsonb(z)) from (select o.b, extract(dow from o.day)::int as w, count(distinct o.day) as n, count(distinct o.day) filter (where o.day >= td - 14) as n14, min(o.day) as first from o where o.day between td - 28 and td - 1 group by 1, 2) z), '[]'::jsonb),
      'use', coalesce((select jsonb_agg(to_jsonb(z)) from (select g.b, g.i, extract(dow from g.day)::int as w, round(coalesce(sum(g.q) filter (where g.day < td), 0), 3) as q, round(coalesce(sum(g.q) filter (where g.day < td and g.day >= td - 14), 0), 3) as q14, round(coalesce(sum(g.q) filter (where g.day = td), 0), 3) as now from g group by 1, 2, 3) z), '[]'::jsonb),
      'miss', coalesce((select jsonb_agg(to_jsonb(z)) from (select s.id, s.l, max(s.n) as n, sum(s.q) as q from s where not exists (select 1 from r where r.key = s.id || '|' || s.l) group by 1, 2 order by 4 desc limit 60) z), '[]'::jsonb)));
end $$;

-- ---------- who may call what ----------
revoke all on function public.sc_pts(text), public.sz_pts(uuid, text), public.sc_points(uuid, jsonb), public.sc_custs(uuid, text, text), public.sc_lapsed(uuid, int), public.sc_alert_set(uuid, jsonb), public.sc_alerts(uuid, date, date), public.sc_demand(uuid) from public, anon, authenticated;
grant execute on function public.sz_pts(uuid, text), public.sc_points(uuid, jsonb), public.sc_custs(uuid, text, text), public.sc_lapsed(uuid, int), public.sc_alert_set(uuid, jsonb), public.sc_alerts(uuid, date, date), public.sc_demand(uuid) to anon, authenticated;
