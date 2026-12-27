-- Shrimp Zone update 15: the number + PIN login of the company system is gone; run it after the page that asks for a username is live
drop function if exists public.sc_login(int, text);
