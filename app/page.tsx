import { redirect } from "next/navigation"
import ProtectedApp from "./_components/ProtectedApp"
import { getServerSupabase } from "../lib/supabase/server"

export default async function Page() {
  const supabase = getServerSupabase()

  // If envs are missing and we couldn't create a client, send user to login
  if (!supabase) {
    redirect("/login")
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  return <ProtectedApp />
}
