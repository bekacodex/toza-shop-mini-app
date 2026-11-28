-- TOZA SHOP UZ: Supabase database schema
-- Run this file in Supabase SQL Editor after creating a project.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  business_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name_uz text not null,
  name_ru text not null default '',
  name_en text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name_uz text not null,
  name_ru text not null default '',
  name_en text not null default '',
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  size text not null default '',
  retail_price numeric(12,2) not null check (retail_price >= 0),
  old_price numeric(12,2) check (old_price is null or old_price >= 0),
  image_url text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Wholesale prices are stored separately so anonymous visitors cannot read them.
create table if not exists public.product_wholesale_prices (
  product_id uuid primary key references public.products(id) on delete cascade,
  wholesale_price numeric(12,2) not null check (wholesale_price >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null default '',
  notes text not null default '',
  payment_method text not null default 'cash' check (payment_method = 'cash'),
  status text not null default 'new' check (status in ('new', 'confirmed', 'preparing', 'delivering', 'completed', 'cancelled')),
  total numeric(12,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_wholesale_prices enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Profiles can be read by owner or admin" on public.profiles;
create policy "Profiles can be read by owner or admin"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Customers can create own profile" on public.profiles;
create policy "Customers can create own profile"
on public.profiles for insert to authenticated
with check (id = auth.uid() and role = 'customer');

drop policy if exists "Owners and admins can update profiles" on public.profiles;
create policy "Owners and admins can update profiles"
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check ((id = auth.uid() and role = 'customer') or public.is_admin());

drop policy if exists "Active categories are public" on public.categories;
create policy "Active categories are public"
on public.categories for select
using (is_active = true or public.is_admin());

drop policy if exists "Active products are public" on public.products;
create policy "Active products are public"
on public.products for select
using (is_active = true or public.is_admin());

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories"
on public.categories for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
on public.products for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Registered customers can read wholesale prices" on public.product_wholesale_prices;
create policy "Registered customers can read wholesale prices"
on public.product_wholesale_prices for select to authenticated
using (true);

drop policy if exists "Admins manage wholesale prices" on public.product_wholesale_prices;
create policy "Admins manage wholesale prices"
on public.product_wholesale_prices for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders"
on public.orders for select to authenticated
using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "Customers create own cash orders" on public.orders;
create policy "Customers create own cash orders"
on public.orders for insert to authenticated
with check (customer_id = auth.uid() and payment_method = 'cash');

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders"
on public.orders for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items"
on public.order_items for select to authenticated
using (
  exists (select 1 from public.orders o
    where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);

drop policy if exists "Customers add items to own orders" on public.order_items;
create policy "Customers add items to own orders"
on public.order_items for insert to authenticated
with check (
  exists (select 1 from public.orders o
    where o.id = order_id and o.customer_id = auth.uid())
);

-- Create a private 'product-images' bucket in Supabase Storage.
-- Admin-only uploads; public read is enabled for storefront product images.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
on storage.objects for select
using (bucket_id = 'product-images');

drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images"
on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images"
on storage.objects for update to authenticated
using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and public.is_admin());
