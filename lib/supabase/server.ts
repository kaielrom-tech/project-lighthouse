import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
} from "./config";

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service-role key.
 * Never import this module from Client Components.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (client) {
    return client;
  }

  client = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return client;
}
