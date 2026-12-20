# Shrimp Zone POS

Call center and branches system for Shrimp Zone. The live site is `index.html` (built by `node build.js online URL KEY`), served by GitHub Pages.
Data lives in Supabase: `supabase/schema.sql` creates the `sz_` tables and functions; every read and write goes through PIN-checked functions.
