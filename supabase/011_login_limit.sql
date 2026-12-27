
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
