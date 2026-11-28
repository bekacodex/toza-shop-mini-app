# TOZA SHOP UZ — Telegram Mini App

Premium, mobile-first storefront starter for TOZA SHOP UZ.

## Current starter features
- Uzbek / Russian / English interface switch
- Responsive product catalog with 3-column mobile grid
- Category filtering and product search
- Cart quantity controls and subtotal
- Wholesale access is designed for every signed-in customer immediately after registration (no admin approval)
- Liquid-glass inspired navigation and sheets
- Vite + React + TypeScript

## Run locally
`npm install`
`npm run dev`

## Important implementation status
This is the frontend starter. Product data is currently demo data. Supabase schema is available in `supabase/schema.sql`. The app still needs a Supabase project, phone OTP authentication configuration, frontend database integration, admin account provisioning, cash checkout, and order notifications to @tozashop_bot. Wholesale prices are stored separately and readable only by authenticated customers. Do not commit bot tokens or database secrets. Do not commit bot tokens or database secrets.

## Deploy
Build with `npm run build`; deploy the generated `dist` directory to a static host, then configure the Telegram bot's Web App URL.
