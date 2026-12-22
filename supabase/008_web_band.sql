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
