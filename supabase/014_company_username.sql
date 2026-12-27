-- Shrimp Zone update 14: the company system logs in with a username and a password, like the branches system.
-- Run after 012_username_login.sql. The number (code) stays as the employee's number in lists and payroll.
alter table public.sc_emp add column if not exists login text;
update public.sc_emp e set login = coalesce((select s.login from public.sz_staff s where e.id = 'own-' || s.id), 'emp' || e.code), rev = nextval('public.sc_rev') where e.login is null;
alter table public.sc_emp alter column login set default 'user-' || left(gen_random_uuid()::text, 8);
alter table public.sc_emp alter column login set not null;
create unique index if not exists sc_emp_login on public.sc_emp (login);
alter table public.sc_login_fail add column if not exists src text;
alter table public.sc_login_fail add column if not exists who text;
create index if not exists sc_login_fail_at on public.sc_login_fail (at);

create or replace function public.sc_emp_json(e public.sc_emp, me public.sc_emp) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'code', e.code, 'n', e.name, 'role', e.role, 'branch', e.branch, 'off', e.off, 'job', e.data->>'job')
    || case
      when me.role in ('owner','hr') or me.id = e.id then jsonb_build_object('d', e.data, 'login', e.login)
      when me.role = 'acc' then jsonb_build_object('d', jsonb_build_object('phone', e.data->'phone', 'sal', e.data->'sal', 'ins', e.data->'ins', 'hire', e.data->'hire', 'left', e.data->'left', 'shift', e.data->'shift', 'offd', e.data->'offd'))
      when me.role = 'bm' and e.branch = me.branch then jsonb_build_object('d', jsonb_build_object('phone', e.data->'phone', 'hire', e.data->'hire', 'left', e.data->'left', 'shift', e.data->'shift', 'offd', e.data->'offd'))
      else '{}'::jsonb end
$$;

-- 10 wrong passwords in 10 minutes lock this username on this internet address (50 from anywhere lock it everywhere); nobody else is affected.
-- The last two limits only stop someone hammering the page with many usernames. Failures come back as {err}: an exception would roll the count back.
create or replace function public.sc_signin(p_user text, p_pass text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.sc_emp; t uuid; v_user text := left(lower(btrim(coalesce(p_user, ''))), 40); v_who text := 'u:' || left(lower(btrim(coalesce(p_user, ''))), 40); v_src text := public.sz_src(); a int; b int; c int; d int;
begin
  select count(*) filter (where f.who = v_who and f.src is not distinct from v_src), count(*) filter (where f.who = v_who), count(*) filter (where f.src = v_src and f.who like 'u:%'), count(*) filter (where f.at > now() - interval '1 minute')
    into a, b, c, d from public.sc_login_fail f where f.at > now() - interval '10 minutes';
  if a >= 10 or b >= 50 or c >= 100 or d >= 300 then return jsonb_build_object('err', 'too_many'); end if;
  select * into e from public.sc_emp x where x.login = v_user;
  if extensions.crypt(left(coalesce(p_pass, ''), 60), coalesce(e.pin_hash, '$2a$08$abcdefghijklmnopqrstuuK2Pc3w6WcVYyYy1Wc0gkZfQb0nN9rGe')) is distinct from e.pin_hash or e.id is null or e.off then
    insert into public.sc_login_fail (src, who) values (v_src, v_who);
    delete from public.sc_login_fail where at < now() - interval '1 hour';
    return jsonb_build_object('err', 'bad_pin');
  end if;
  delete from public.sc_login_fail f where f.who = v_who and f.src is not distinct from v_src;
  insert into public.sc_sessions (emp_id) values (e.id) returning token into t;
  delete from public.sc_sessions where last_seen < now() - interval '30 days';
  return jsonb_build_object('token', t);
end $$;

create or replace function public.sc_pin(p_token uuid, p_old text, p_new text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token);
begin
  if (select count(*) from public.sc_login_fail f where f.who = 'p:' || me.id and f.at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('err', 'too_many'); end if;
  if me.pin_hash <> extensions.crypt(left(coalesce(p_old, ''), 60), me.pin_hash) then insert into public.sc_login_fail (src, who) values (public.sz_src(), 'p:' || me.id); return jsonb_build_object('err', 'bad_pin'); end if;
  if coalesce(p_new, '') !~ '^[!-~]{6,40}$' then return jsonb_build_object('err', 'bad_new'); end if;
  update public.sc_emp set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 8)) where id = me.id;
  delete from public.sc_sessions where emp_id = me.id and token <> p_token;
  perform public.sc_note(me.id, 'pin', me.id, null, null);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.sc_emp_save(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.sc_emp := public.sc_me(p_token); cur public.sc_emp; nid text := p->>'id'; ncode int; r public.sc_emp; lg text := nullif(lower(btrim(p->>'login')), '');
begin
  if me.role not in ('owner','hr') then raise exception 'forbidden'; end if;
  select * into cur from public.sc_emp where id = nid for update;
  -- HR runs the staff files but cannot touch management, HR or accounts users (their own included)
  if me.role = 'hr' and (p->>'role' in ('owner','hr','acc') or cur.role in ('owner','hr','acc')) then raise exception 'forbidden'; end if;
  if cur.id = me.id and (p->>'role' is distinct from 'owner' or coalesce((p->>'off')::boolean, false)) then raise exception 'self_lock'; end if;
  if char_length(btrim(coalesce(p->>'n', ''))) < 2 then raise exception 'bad_name'; end if;
  if p->>'role' = 'bm' and nullif(p->>'branch', '') is null then raise exception 'need_branch'; end if;
  if (p->>'pin' is not null or cur.id is null) and coalesce(p->>'pin', '') !~ '^[!-~]{6,40}$' then raise exception 'bad_new'; end if;
  if lg is not null and lg !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then raise exception 'bad_login'; end if;
  if exists (select 1 from public.sc_emp x where x.login = lg and x.id <> nid) then raise exception 'login_taken'; end if;
  if cur.id is null then
    ncode := coalesce((p->>'code')::int, (select greatest(100, max(code)) + 1 from public.sc_emp));
    if exists (select 1 from public.sc_emp where code = ncode) then raise exception 'code_taken'; end if;
    insert into public.sc_emp (id, code, login, name, role, branch, off, data, pin_hash)
    values (nid, ncode, coalesce(lg, 'emp' || ncode), btrim(p->>'n'), p->>'role', nullif(p->>'branch', ''), false, coalesce(p->'d', '{}'::jsonb), extensions.crypt(p->>'pin', extensions.gen_salt('bf', 8))) returning * into r;
  else
    update public.sc_emp set name = btrim(p->>'n'), login = coalesce(lg, login), role = p->>'role', branch = nullif(p->>'branch', ''), off = coalesce((p->>'off')::boolean, false), data = coalesce(p->'d', data),
      pin_hash = case when p->>'pin' is not null then extensions.crypt(p->>'pin', extensions.gen_salt('bf', 8)) else pin_hash end,
      rev = nextval('public.sc_rev'), updated_at = now() where id = nid returning * into r;
    if r.off or p->>'pin' is not null then delete from public.sc_sessions where emp_id = nid and token <> p_token; end if;
  end if;
  perform public.sc_note(me.id, case when cur.id is null then 'emp_new' else 'emp_edit' end, nid, case when cur.id is not null then to_jsonb(cur) - 'pin_hash' end, to_jsonb(r) - 'pin_hash');
  return jsonb_build_object('id', r.id, 'code', r.code, 'login', r.login);
end $$;

revoke all on function public.sc_signin(text, text) from public, anon, authenticated;
grant execute on function public.sc_signin(text, text) to anon, authenticated;
