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
