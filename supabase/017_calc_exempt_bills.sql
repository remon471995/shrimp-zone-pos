-- Shrimp Zone update 17: bills with tax or service removed.
-- The branches system stores noTax / noService as {by, at}; the company totals read them as true/false and stopped with an error.
-- Safe to run more than once. Changes one function, no data.
create or replace function public.sc_calc(o jsonb, st jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare sub numeric; disc numeric := 0; base numeric; net numeric; sv numeric := 0; tr numeric := 0; vat numeric; fee numeric; vp numeric := coalesce((st->>'vat')::numeric, 0); ty text := o->>'type';
begin
  select coalesce(sum((l->>'p')::numeric * (l->>'q')::numeric), 0) into sub from jsonb_array_elements(coalesce(o->'lines', '[]'::jsonb)) l;
  if jsonb_typeof(o->'disc') = 'object' then disc := case when o->'disc'->>'kind' = 'pct' then round(sub * (o->'disc'->>'val')::numeric / 100, 2) else least((o->'disc'->>'val')::numeric, sub) end; end if;
  base := sub - disc; net := case when coalesce((st->>'vatIncluded')::boolean, false) then base / (1 + vp / 100) else base end;
  if coalesce((st->'serviceOn'->>ty)::boolean, false) and coalesce(o->>'noService', 'false') = 'false' then sv := round(net * coalesce((st->>'service')::numeric, 0) / 100, 2); end if;
  if coalesce((st->'tourismOn'->>ty)::boolean, false) and coalesce(o->>'noTax', 'false') = 'false' then tr := round(net * coalesce((st->>'tourism')::numeric, 0) / 100, 2); end if;
  vat := case when coalesce(o->>'noTax', 'false') <> 'false' then 0 else round((net + sv) * vp / 100, 2) end;
  fee := case when ty = 'delivery' then coalesce(nullif(o->>'fee', '')::numeric, 0) else 0 end;
  return jsonb_build_object('t', round(net + sv + tr + vat + fee, 2), 'tax', vat + tr, 'disc', disc);
end $$;
