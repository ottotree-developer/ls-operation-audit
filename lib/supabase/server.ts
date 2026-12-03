import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NoopRealtimeTransport } from "./no-realtime-transport";

/** Cookie-based Supabase client for use in Server Components, Server Actions, and Route Handlers. */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component that can't set cookies — the
            // middleware refresh already handles session persistence.
          }
        },
      },
      realtime: { transport: NoopRealtimeTransport as never },
    }
  );
}
