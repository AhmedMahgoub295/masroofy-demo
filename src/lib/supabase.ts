import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** The one switch between local mode and Supabase mode: both public env vars must be present. */
export const isSupabaseConfigured = Boolean(url && anon && url.startsWith('http'));
export const allowPlanSimulation = process.env.NEXT_PUBLIC_ALLOW_PLAN_SIMULATION === 'true';

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured');
  return (client ??= createClient(url!, anon!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }));
}
