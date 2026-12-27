
-- update 13: the PIN-only login is gone; run it after the page that asks for a username is live
drop function if exists public.sz_login(text, float8, float8, float8);
drop function if exists public.sz_locked();
