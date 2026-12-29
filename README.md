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
- Transactional checkout RPC with server-side price calculation and stock reservation
- Cash-only orders saved to Supabase
- Authenticated Supabase Edge Function for Telegram group notifications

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

## Secure checkout and Telegram order notifications

1. In Supabase **SQL Editor**, run the complete file `supabase/migrations/20261128_secure_checkout.sql` from this repository. It creates the `place_order` RPC, validates stock and prices on the database, and removes direct customer insert access to orders/order items.
2. Deploy the Edge Function from `supabase/functions/notify-order/index.ts` with the Supabase CLI:

```bash
supabase functions deploy notify-order
```

3. Add these values as **Edge Function secrets** in Supabase (Project Settings → Edge Functions → Secrets, or with `supabase secrets set`):
   - `TELEGRAM_BOT_TOKEN` — the token from BotFather. Keep it private; never add it to GitHub or frontend environment variables.
   - `TELEGRAM_CHAT_ID` — the order group ID. For the current TOZA SHOP group, use `-1005720009010`.
   - Supabase project environment values are read only by the Edge Function server runtime; do not add them to the frontend.

The bot must remain in the order group and have permission to send messages. The Mini App calls the database RPC first; after the order is safely saved, the Edge Function sends the formatted order to Telegram. If Telegram is temporarily unavailable, the order remains saved in Supabase and the customer sees a notification warning.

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

## Remaining before launch

- Deploy the SQL migration and Edge Function, then add the Telegram bot token as a Supabase secret
- Admin order management screen
- Production build and browser testing

Never put bot tokens, database passwords, Supabase Secret keys, or `service_role` keys in the frontend or Git repository.


## Admin Panel visual release v0.2.0
- Apple-inspired iOS Liquid Glass interface across dashboard and business modules.
- Frosted translucent surfaces, backdrop blur, soft glass borders, rounded controls and responsive layouts.
- Shared version number is displayed in the Admin Panel footer and settings.
- Admin Panel release version: `0.2.0`.


## Admin and storefront refinement v0.2.1
- Replaced the photographic Admin Panel background with an original CSS ambient gradient and layered Liquid Glass surfaces.
- Improved dark/light contrast, sidebar scrolling, help access, and account sign-out access.
- Added a working notification popover and separated new/in-progress orders from completed/cancelled order history.
- Kept data updates quiet: realtime subscriptions remain primary, with a slower background fallback and no focus-triggered refresh.
- Fixed product stock quantity loading for dashboard stock alerts.
- Added storefront product sorting and a favourites-only filter.


## Admin UX refinement v0.2.2
- Reworked typography for clearer glyphs, stronger hierarchy and more readable table text.
- Replaced the light theme with a neutral cool-white glass palette and corrected inherited dark-mode text colors.
- Collapsed the desktop sidebar to an icon rail that expands on hover or keyboard focus; hid the oversized scrollbar while preserving scrolling.
- Added global search suggestions across orders, products, customers and categories, including Ctrl/Cmd+K focus and Enter selection.
- Added a seven-day revenue bar chart and order-status donut chart to the dashboard.
- Removed the stock photo background entirely.


## Navigation and visual polish v0.2.3
- Fixed equal sizing and alignment for every collapsed sidebar icon; navigation groups now use a consistent compact rhythm.
- Expanding the sidebar now smoothly shifts the main workspace instead of covering dashboard content.
- Refined native select dropdown contrast for dark and light themes, including order-status selectors.
- Reduced excessive glass blur and strengthened subtle surface shadows and borders.
- Added restrained animated ambient light layers and polished hover/active motion, respecting reduced-motion preferences.


## Sidebar icon sizing fix v0.2.4
- Prevented the brand mark, workspace badge, navigation glyphs and bottom user/help icons from shrinking inside the compact sidebar rail.
- Standardized icon tile dimensions and centered SVG glyphs with fixed flex bases to prevent clipping and uneven positioning.

## v0.2.5 — Excel, orders and Telegram
- Added Excel product template download and bulk import for names, size, retail price, optional old price, image, category and active state.
- Expanded Admin order retrieval beyond 100 records.
- Customer order history loads items and status history separately and refreshes on order Realtime events.
- Added authenticated `update-order-status` Edge Function for Telegram group/customer status notifications. Deploy it separately after configuring Supabase secrets.
