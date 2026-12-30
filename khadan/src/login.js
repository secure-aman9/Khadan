import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

// Login ke baad role milta hai: owner / gate / driver / staff
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error('Email ya password galat hai')

  const { data: profile, error: e2 } = await supabase
    .from('profiles').select('name, role').eq('id', data.user.id).single()
  if (e2) throw new Error('Is user ka role set nahi hai')
  return profile
}
