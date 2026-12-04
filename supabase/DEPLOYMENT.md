# TOZA SHOP — backend deployment notes

## Database migrations

Run these SQL files in the Supabase SQL Editor, in this exact order:

1. `20261204_customer_and_order_foundation.sql`
2. `20261204_checkout_without_stock_decrement.sql`
3. `20261204_admin_settings_and_telegram_security.sql`

The existing `20261128_secure_checkout.sql` migration is the earlier checkout baseline and should not be run again if it was already applied. The new checkout migration replaces that function so product stock is not decremented when a customer orders.

## Edge Functions

Deploy or update these functions from the matching folders:

- `telegram-auth`
- `telegram-bot-webhook`
- `notify-order` (update the existing deployed function)
- `send-campaign`
- `set-delivery-fee`
- `telegram-webhook-control`

The Telegram webhook and Telegram auth endpoints validate their own requests. Campaign, delivery-fee and webhook-control functions require a signed-in administrator.

## Supabase function secrets

Keep the existing secrets:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

Add these secrets without sharing their values in chat:

- `TELEGRAM_WEBHOOK_SECRET` — a long random secret used in Telegram's webhook header
- `TELEGRAM_ADMIN_ID` — the administrator's numeric Telegram user ID
- `TOZA_SHOP_WEBAPP_URL` — `https://bekacodex.github.io/toza-shop-mini-app/`
- `TOZA_SHOP_CONTACT_URL` — the administrator's Telegram profile link, e.g. `https://t.me/username`
- `TOZA_SHOP_CHANNEL_URL` — the public TOZA SHOP channel link
- `TOZA_WELCOME_STICKER_ID` — optional Telegram sticker file_id

Supabase automatically provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions.

## Telegram webhook activation

The webhook endpoint will be:

`https://kpvehoubdfhfhwngjwka.supabase.co/functions/v1/telegram-bot-webhook`

Do not set this webhook until the new Edge Functions have been deployed and the secrets above have been added. Telegram permits only one active webhook per bot, so setting this endpoint replaces the bot's current webhook. The new handler includes the described /start registration flow and the order-status callback handling.

When configuring the webhook, set the `secret_token` to the exact value of `TELEGRAM_WEBHOOK_SECRET` and include these update types:

- `message`
- `callback_query`

## Admin access

After Telegram registration has created the Supabase Auth user, set that user's `profiles.role` to `admin` once in Supabase Table Editor. The webhook also checks `TELEGRAM_ADMIN_ID` before accepting status changes from Telegram.
