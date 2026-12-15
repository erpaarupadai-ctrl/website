import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
const supabaseAnonKey = import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined;

export const isCloudConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes("PLACEHOLDER") &&
    !supabaseAnonKey.includes("PLACEHOLDER"),
);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isCloudConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export async function invokeCloudEdgeFunction<TResponse>(
  functionName: "extract-bill" | "verify-bill" | "aging-alerts",
  payload: unknown,
): Promise<{ data: TResponse | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: "CLOUD_NOT_CONFIGURED" };
  }
  const { data, error } = await client.functions.invoke<TResponse>(functionName, {
    body: payload as Record<string, unknown>,
  });
  if (error) {
    return { data: null, error: error.message };
  }
  return { data: data ?? null, error: null };
}

export async function getPrivateBillImageSignedUrl(
  storagePath: string,
  expiresInSeconds = 300,
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.storage
    .from("bill-images")
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error) return null;
  return data?.signedUrl ?? null;
}
