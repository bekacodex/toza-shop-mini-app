# TOZA SHOP Admin

Premium Apple-inspired administrator app. This is a separate Vite application inside the existing repository; the customer Mini App remains a customer-only shopping and profile experience; the embedded admin panel has been removed.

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

## Administrator accounts

Use a separate Supabase Auth account for every administrator; do not share one login.

1. In Supabase Dashboard, open **Authentication → Users** and create/invite each administrator with their own email.
2. Copy each Auth user's UUID.
3. In the SQL Editor, grant that user the administrator role:

```sql
update public.profiles
set role = 'admin'
where id = 'AUTH_USER_UUID';
```

4. Each administrator signs in to this Admin app with their own email and password.

The browser app only uses the publishable key. Never expose the Supabase service-role key in `.env.local` or frontend code. Ensure your database RLS policies permit the intended admin operations and restrict customer data to authorized admins.
