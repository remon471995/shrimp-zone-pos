# Shrimp Zone POS

Call center and branches system for Shrimp Zone. The live site is `index.html` (built by `node build.js online URL KEY`), served by GitHub Pages.
Data lives in Supabase: `supabase/schema.sql` creates the `sz_` tables and functions; every read and write goes through PIN-checked functions.

## Restaurant website (`site/`)

`site/` is the customer website (menu, cart). Its "ابعت الطلب" button sends the order to the
call center's "أوردرات الموقع" screen (RPC `sz_web_order`), and the menu is read from the system at load
(RPC `sz_web_menu`, update `supabase/003_web_menu.sql`), so prices follow الإعدادات > المنيو.
Sources are in `site-src/`; build with
`node site-src/build.js --data-from <page with sz-data> --web <SUPABASE_URL> <PUBLISHABLE_KEY> --out site/index.html`.
