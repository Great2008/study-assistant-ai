import { createClient } from '@supabase/supabase-js'

export function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8').send(body)
}

export async function requireUser(req) {
  const authorization = req.headers.authorization || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : ''
  if (!token) return { error: 'Sign in to use Study Assistant AI.', status: 401 }

  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return { error: 'Supabase server configuration is missing.', status: 503 }

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data?.user) return { error: 'Your session is invalid or expired. Please sign in again.', status: 401 }
  return { user: data.user }
}

export function inferenceConfig() {
  const baseUrl = (process.env.INFERENCE_API_URL || '').replace(/\/+$/, '')
  const apiKey = process.env.INFERENCE_API_KEY || ''
  if (!baseUrl || !apiKey) return null
  return { baseUrl, apiKey }
}
