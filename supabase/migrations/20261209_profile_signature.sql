-- A user's saved signature (PNG data URL), set from "Add signature" in the
-- top bar and put into any signature box with its "+" button. Users already
-- may update their own profile row; the access-field guard doesn't touch it.
alter table public.profiles add column if not exists signature text;
