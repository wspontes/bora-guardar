// Supabase client configuration
// User will replace these with their actual Supabase credentials

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://your-project.supabase.co'
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key'

import { createClient, SupabaseClient } from '@supabase/supabase-js'

export const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshSession: true,
    flowType: 'pkce' as const,
    storage: localStorage,
  },
})

export type { SupabaseClient }