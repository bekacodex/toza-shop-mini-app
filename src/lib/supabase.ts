import { createClient } from '@supabase/supabase-js';

// The Supabase URL and publishable key are intended for browser use.
// A secret/service-role key must NEVER be placed in this file.
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://kpvehoubdfhfhwngjwka.supabase.co';

const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_9KFbVdrdA7ChZgfupGGSTQ_BRWpNipa';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const isSupabaseConfigured = true;
