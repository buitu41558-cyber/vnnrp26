import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  'https://xbbyazlqehbbsdeqmuxw.supabase.co',
  'sb_publishable_RlrApGsoEBaquDwU5s4xLQ_nWN6UMry',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'nrp-auth',
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
  }
);
