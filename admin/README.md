# TOZA SHOP Admin

Premium Apple-inspired administrator app. This is a separate Vite application inside the existing repository; the customer Mini App remains untouched.

## Local development

```bash
cd admin
npm install
```

Create `.env.local` in this directory:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Then run:

```bash
npm run dev
```

## Build

```bash
npm run build
```

## Access control

The app signs in through Supabase Auth and checks `profiles.role = 'admin'` before rendering the admin workspace. Keep Row Level Security enabled. Never place a service-role key in browser code.

## Deployment

Deploy this directory as its own static site with the build command `cd admin && npm install && npm run build` and output directory `admin/dist`. Configure the two Vite environment variables in the hosting provider.
