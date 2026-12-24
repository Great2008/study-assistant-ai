import { supabase } from './supabase'

async function authorizedFetch(path, options = {}) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const token = data?.session?.access_token
  if (!token) throw new Error('Your session has expired. Please sign in again.')

  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + token,
      ...(options.headers || {}),
    },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload?.error || 'The hosted AI request failed.')
  return payload
}

export async function checkHostedService() {
  return authorizedFetch('/api/ai/health')
}

export async function generateHostedAnswer({ question, sources = [] }) {
  const payload = await authorizedFetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, sources }),
  })
  if (typeof payload.answer !== 'string' || !payload.answer.trim()) {
    throw new Error('The hosted model returned an empty answer.')
  }
  return payload
}
