-- TOZA SHOP admin settings and Telegram identity protection.

create table if not exists public.shop_settings (
  setting_key text primary key,
  numeric_value numeric(12,2),
  text_value text,
  updated_at timestamptz not null default now()
);

insert into public.shop_settings(setting_key,numeric_value)
values ('free_delivery_minimum',200000)
on conflict (setting_key) do nothing;

alter table public.shop_settings enable row level security;

drop policy if exists "Shop settings are readable" on public.shop_settings;
create policy "Shop settings are readable"
on public.shop_settings for select
using (true);

drop policy if exists "Admins manage shop settings" on public.shop_settings;
create policy "Admins manage shop settings"
on public.shop_settings for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- A customer must not be able to claim another Telegram account from the browser.
create or replace function public.protect_telegram_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.role() = 'authenticated'
     and not public.is_admin()
     and (
       new.telegram_id is distinct from old.telegram_id
       or new.telegram_username is distinct from old.telegram_username
     ) then
    raise exception 'Telegram identity can only be changed by the trusted server.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_telegram_identity on public.profiles;
create trigger profiles_protect_telegram_identity
before update on public.profiles
for each row execute function public.protect_telegram_identity();
