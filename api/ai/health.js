import { inferenceConfig, json, requireUser } from '../../lib/server/ai.js'

export const config = { maxDuration: 15 }

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return json(res, 405, { error: 'Method not allowed.' })
  }

  const auth = await requireUser(req)
  if (auth.error) return json(res, auth.status, { error: auth.error })

  const config = inferenceConfig()
  if (!config) return json(res, 503, { ready: false, error: 'The hosted AI service has not been configured yet.' })

  try {
    const response = await fetch(config.baseUrl + '/health', { signal: AbortSignal.timeout(10000) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      return json(res, 503, { ready: false, error: payload?.error?.message || 'The AI model is starting or temporarily unavailable.' })
    }
    return json(res, 200, { ready: true, model: 'Qwen2.5-1.5B-Instruct', runtime: 'llama.cpp CPU' })
  } catch {
    return json(res, 503, { ready: false, error: 'The hosted AI service is asleep or unreachable. It may need time to wake up.' })
  }
}
