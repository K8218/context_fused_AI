"use client"

import type React from "react"

import { useState } from "react"
import { getBrowserSupabase } from "../../../lib/supabase/client"
import Link from "next/link"

export default function LoginPage() {
  const supabase = getBrowserSupabase()
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    setError(null)

    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        window.location.href = "/"
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || `${window.location.origin}/auth/callback`,
          },
        })
        if (error) throw error
        setMessage("Check your inbox for a confirmation link. After confirming, you'll be redirected here to sign in.")
        setMode("signin")
      }
    } catch (err: any) {
      setError(err?.message || "Authentication failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white shadow-sm rounded-lg p-6">
        <h1 className="text-xl font-semibold text-gray-900 text-center">Welcome</h1>
        <p className="text-sm text-gray-600 text-center mt-1">
          {mode === "signin" ? "Sign in to continue" : "Create your account"}
        </p>

        <div className="mt-4 flex justify-center gap-2">
          <button
            onClick={() => setMode("signin")}
            className={`px-3 py-1 rounded ${mode === "signin" ? "bg-blue-600 text-white" : "bg-gray-100"}`}
          >
            Sign In
          </button>
          <button
            onClick={() => setMode("signup")}
            className={`px-3 py-1 rounded ${mode === "signup" ? "bg-blue-600 text-white" : "bg-gray-100"}`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded border px-3 py-2"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded border px-3 py-2"
              placeholder="********"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white rounded py-2 disabled:opacity-60"
          >
            {loading ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
          </button>

          {message && <p className="text-sm text-green-600">{message}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>

        <p className="text-xs text-gray-500 text-center mt-6">
          Problems signing in? After confirming your email, return to{" "}
          <Link href="/" className="text-blue-600 underline">
            Home
          </Link>
          .
        </p>
      </div>
    </main>
  )
}
