-- Checkout v2: keep stock informational only and attach saved delivery locations.
-- Run after 20261204_customer_and_order_foundation.sql.

drop function if exists public.place_order(jsonb, text, text, text, text, text);

create or replace function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_notes text default '',
  p_price_mode text default 'retail',
  p_delivery_address_id uuid default null,
  p_delivery_latitude double precision default null,
  p_delivery_longitude double precision default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_order_id uuid;
  v_total numeric(12,2) := 0;
  v_item record;
  v_product public.products%rowtype;
  v_price numeric(12,2);
  v_address_text text := trim(coalesce(p_delivery_address, ''));
  v_latitude double precision := p_delivery_latitude;
  v_longitude double precision := p_delivery_longitude;
begin
  if v_user is null then
    raise exception 'Buyurtma berish uchun tizimga kiring.';
  end if;
  if coalesce(p_price_mode, '') not in ('retail', 'wholesale') then
    raise exception 'Narx turi noto‘g‘ri.';
  end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 100 then
    raise exception 'Savat bo‘sh yoki mahsulotlar soni noto‘g‘ri.';
  end if;
  if coalesce(trim(p_customer_name), '') = ''
     or coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'Ism va telefon raqamini kiriting.';
  end if;
  if not exists (select 1 from public.profiles where id = v_user) then
    raise exception 'Profil topilmadi. Qayta tizimga kiring.';
  end if;

  if p_delivery_address_id is not null then
    select address_text, latitude, longitude
      into v_address_text, v_latitude, v_longitude
    from public.customer_addresses
    where id = p_delivery_address_id and customer_id = v_user;
    if not found then
      raise exception 'Tanlangan manzil topilmadi.';
    end if;
  end if;
  if coalesce(trim(v_address_text), '') = '' then
    raise exception 'Yetkazib berish manzilini tanlang yoki kiriting.';
  end if;

  insert into public.orders (
    customer_id, customer_name, customer_phone, delivery_address,
    delivery_address_id, delivery_latitude, delivery_longitude,
    notes, payment_method, total, subtotal, delivery_fee
  ) values (
    v_user, trim(p_customer_name), trim(p_customer_phone), trim(v_address_text),
    p_delivery_address_id, v_latitude, v_longitude,
    coalesce(trim(p_notes), ''), 'cash', 0, 0, 0
  ) returning id into v_order_id;

  for v_item in
    select product_id, sum(quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    group by product_id
  loop
    if v_item.product_id is null or v_item.quantity is null or v_item.quantity < 1 then
      raise exception 'Savatdagi mahsulot ma’lumoti noto‘g‘ri.';
    end if;

    select * into v_product
    from public.products
    where id = v_item.product_id and is_active = true;

    if not found then
      raise exception 'Mahsulot topilmadi yoki sotuvda mavjud emas.';
    end if;

    if p_price_mode = 'wholesale' then
      select wholesale_price into v_price
      from public.product_wholesale_prices
      where product_id = v_product.id;
      v_price := coalesce(v_price, v_product.retail_price);
    else
      v_price := v_product.retail_price;
    end if;

    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price, line_total
    ) values (
      v_order_id, v_product.id, coalesce(nullif(v_product.name_ru, ''), v_product.name_uz),
      v_item.quantity, v_price, v_price * v_item.quantity
    );

    v_total := v_total + (v_price * v_item.quantity);
  end loop;

  update public.orders
    set total = v_total, subtotal = v_total
    where id = v_order_id;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', (select order_number from public.orders where id = v_order_id),
    'total', v_total
  );
end;
$$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, uuid, double precision, double precision) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, uuid, double precision, double precision) to authenticated;
