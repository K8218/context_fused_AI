"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { getBrowserSupabase } from "../../../lib/supabase/client"

export default function AuthCallback() {
  const params = useSearchParams()
  const supabase = getBrowserSupabase()
  const [status, setStatus] = useState("Finalizing sign-in...")

  useEffect(() => {
    async function run() {
      try {
        const code = params.get("code")
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
        }
        setStatus("Success! Redirecting...")
        window.location.replace("/")
      } catch (e: any) {
        setStatus(`Error: ${e?.message || "could not complete sign-in"}`)
        // Fallback: still attempt redirect to login after short delay
        setTimeout(() => window.location.replace("/login"), 2000)
      }
    }
    run()
  }, [params, supabase])

  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-sm text-gray-700">{status}</div>
    </main>
  )
}
