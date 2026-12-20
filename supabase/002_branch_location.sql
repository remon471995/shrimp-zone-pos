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
