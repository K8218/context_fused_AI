"use client"

import { createBrowserClient } from "@supabase/ssr"

let _supabase: ReturnType<typeof createBrowserClient> | null = null

export function getBrowserSupabase() {
  if (_supabase) return _supabase
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) {
    console.log("[v0] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY")
  }
  _supabase = createBrowserClient(url as string, key as string)
  return _supabase
}
