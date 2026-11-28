-- Secure checkout: calculate prices and reserve stock inside PostgreSQL.
alter table public.orders
  add column if not exists telegram_notified_at timestamptz;

drop policy if exists "Customers create own cash orders" on public.orders;
drop policy if exists "Customers add items to own orders" on public.order_items;
revoke insert on public.orders from anon, authenticated;
revoke insert on public.order_items from anon, authenticated;

create or replace function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_notes text default '',
  p_price_mode text default 'retail'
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
  v_new_stock integer;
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
     or coalesce(trim(p_customer_phone), '') = ''
     or coalesce(trim(p_delivery_address), '') = '' then
    raise exception 'Ism, telefon va manzilni kiriting.';
  end if;
  if not exists (select 1 from public.profiles where id = v_user) then
    raise exception 'Profil topilmadi. Qayta tizimga kiring.';
  end if;

  insert into public.orders (
    customer_id, customer_name, customer_phone, delivery_address, notes, payment_method, total
  ) values (
    v_user, trim(p_customer_name), trim(p_customer_phone),
    trim(p_delivery_address), coalesce(trim(p_notes), ''), 'cash', 0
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
    where id = v_item.product_id and is_active = true
    for update;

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

    update public.products
      set stock_quantity = stock_quantity - v_item.quantity,
          updated_at = now()
      where id = v_product.id
        and stock_quantity >= v_item.quantity
      returning stock_quantity into v_new_stock;

    if not found then
      raise exception '“%” mahsulotidan omborda yetarli miqdor yo‘q.', v_product.name_uz;
    end if;

    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price, line_total
    ) values (
      v_order_id, v_product.id, v_product.name_uz, v_item.quantity,
      v_price, v_price * v_item.quantity
    );

    v_total := v_total + (v_price * v_item.quantity);
  end loop;

  update public.orders set total = v_total where id = v_order_id;

  return jsonb_build_object('order_id', v_order_id, 'total', v_total);
end;
$$;

revoke all on function public.place_order(jsonb, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text) to authenticated;
