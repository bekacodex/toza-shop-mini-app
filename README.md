# TOZA SHOP UZ — Telegram Mini App

Premium, mobile-first storefront starter for TOZA SHOP UZ.

## Current starter features
- Uzbek / Russian / English interface switch
- Responsive product catalog with 3-column mobile grid
- Category filtering and product search
- Cart quantity controls and subtotal
- Wholesale entry screen placeholder
- Liquid-glass inspired navigation and sheets
- Vite + React + TypeScript

## Run locally
`npm install`
`npm run dev`

## Important implementation status
This is the frontend starter. Product data is currently demo data. Telegram authentication, Supabase database, wholesale customer registration/approval, cash checkout, and order notifications to @tozashop_bot still need backend setup and secure environment variables. Do not commit bot tokens or database secrets.

## Deploy
Build with `npm run build`; deploy the generated `dist` directory to a static host, then configure the Telegram bot's Web App URL.
