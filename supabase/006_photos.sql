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
