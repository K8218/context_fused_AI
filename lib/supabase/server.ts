import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"

export function getServerSupabase() {
  const cookieStore = cookies()

  // Prefer server-only vars; fall back to NEXT_PUBLIC_* in preview
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    // Avoid throwing inside createServerClient; let caller redirect gracefully.
    console.log(
      "[v0] Missing Supabase envs. Set SUPABASE_URL and SUPABASE_ANON_KEY (or NEXT_PUBLIC_* fallbacks) in Project Settings.",
    )
    // Return null so pages can short-circuit.
    return null as unknown as ReturnType<typeof createServerClient>
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get: (name: string) => {
        try {
          return cookieStore.get(name)?.value
        } catch {
          return undefined
        }
      },
      set: (name: string, value: string, options: any) => {
        try {
          cookieStore.set({ name, value, ...options })
        } catch {}
      },
      remove: (name: string, options: any) => {
        try {
          cookieStore.set({ name, value: "", ...options })
        } catch {}
      },
    },
  })

  return supabase
}
