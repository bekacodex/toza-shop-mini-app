-- TOZA SHOP CRM / ERP / Finance / Campaigns expansion
-- Additive migration: existing customers, products and orders remain intact.

create table if not exists public.shop_campaigns (
  id uuid primary key default gen_random_uuid(),
  title_uz text not null,
  title_ru text not null,
  description_uz text not null default '',
  description_ru text not null default '',
  image_url text,
  button_text_uz text not null default 'Batafsil',
  button_text_ru text not null default 'Подробнее',
  target_url text,
  starts_at timestamptz,
  ends_at timestamptz,
  priority integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_campaigns_active_dates_idx on public.shop_campaigns(is_active, starts_at, ends_at, priority desc);

create table if not exists public.shop_expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'other',
  amount numeric(14,2) not null check (amount > 0),
  expense_date date not null default current_date,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shop_expenses_date_idx on public.shop_expenses(expense_date desc);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  movement_type text not null check (movement_type in ('in','out','adjustment')),
  quantity integer not null check (quantity > 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  reason text not null default '',
  reference text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_product_date_idx on public.stock_movements(product_id, created_at desc);

create or replace function public.apply_stock_movement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.movement_type = 'in' then
    update public.products set stock_quantity = coalesce(stock_quantity,0) + new.quantity where id = new.product_id;
  elsif new.movement_type = 'out' then
    update public.products set stock_quantity = coalesce(stock_quantity,0) - new.quantity where id = new.product_id;
  else
    update public.products set stock_quantity = new.quantity where id = new.product_id;
  end if;
  return new;
end;
$$;
drop trigger if exists stock_movements_apply on public.stock_movements;
create trigger stock_movements_apply after insert on public.stock_movements
for each row execute function public.apply_stock_movement();

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  note text not null,
  tag text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists customer_notes_customer_idx on public.customer_notes(customer_id, created_at desc);

create table if not exists public.shop_staff (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  phone text,
  role_title text not null default 'operator',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.shop_campaigns enable row level security;
alter table public.shop_expenses enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customer_notes enable row level security;
alter table public.shop_staff enable row level security;

drop policy if exists "Public read active campaigns" on public.shop_campaigns;
create policy "Public read active campaigns" on public.shop_campaigns for select
using (is_active = true and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));
drop policy if exists "Admins manage campaigns" on public.shop_campaigns;
create policy "Admins manage campaigns" on public.shop_campaigns for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage expenses" on public.shop_expenses;
create policy "Admins manage expenses" on public.shop_expenses for all to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage stock movements" on public.stock_movements;
create policy "Admins manage stock movements" on public.stock_movements for all to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage customer notes" on public.customer_notes;
create policy "Admins manage customer notes" on public.customer_notes for all to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage shop staff" on public.shop_staff;
create policy "Admins manage shop staff" on public.shop_staff for all to authenticated
using (public.is_admin()) with check (public.is_admin());

grant select on public.shop_campaigns to anon, authenticated;
grant all on public.shop_campaigns, public.shop_expenses, public.stock_movements, public.customer_notes, public.shop_staff to authenticated;
