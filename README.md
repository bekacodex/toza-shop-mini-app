# TOZA SHOP UZ — Telegram Mini App

Premium mobile-first storefront for TOZA SHOP UZ.

## Implemented
- Uzbek / Russian / English interface switch
- Supabase product and category reads
- Responsive product catalog, category filters and search
- Customer email/password sign-up and sign-in
- Customer profile and sign-out
- Separate wholesale price table; signed-in customers can read wholesale prices
- Admin dashboard for categories and products (create, edit, delete)
- Product image uploads to Supabase Storage
- Product visibility, stock quantity, retail/old/wholesale prices

## Supabase configuration

Set these public environment variables in the hosting provider or local `.env`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Only the Publishable key belongs in browser code. Never expose a Supabase Secret or `service_role` key in frontend code or a `VITE_` variable.

## First admin account

1. Register a normal customer account in the app and sign in once so the `profiles` row is created.
2. In Supabase, open **SQL Editor → New query**.
3. Replace `admin@example.com` below with the exact email used for that account, then run:

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and lower(u.email) = lower('admin@example.com');
```

4. Sign out of the Mini App and sign in again. The **Admin panelga kirish** button will appear in Profile.

Do not allow customers to choose their own role. The database RLS policy prevents self-promotion; only an existing administrator can manage catalog data.

## Run locally

```bash
npm install
npm run dev
```

## Build and deploy

```bash
npm run build
```

Deploy the generated `dist` directory to a static host, configure the two public Supabase environment variables, then set the deployed URL as the Telegram bot's Web App URL.

## Not yet implemented

- Secure cash checkout with server-side price calculation
- Telegram bot order notifications (requires a server-side function and a bot token stored as a secret)
- Admin order management screen
- Production build and browser testing

Never put bot tokens, database passwords, Supabase Secret keys, or `service_role` keys in the frontend or Git repository.
