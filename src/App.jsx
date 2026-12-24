import { isSupabaseConfigured } from './lib/supabase'

export default function App() {
  return (
    <main className="app">
      <div className="app-card">
        <div className="brand-icon">SA</div>

        <p className="eyebrow">
          YOUR INTELLIGENT LEARNING COMPANION
        </p>

        <h1>Study Assistant AI</h1>

        <p className="description">
          A smarter way to learn, understand and grow.
        </p>

        <div className="status">
          <span className={`status-dot ${isSupabaseConfigured ? 'ready' : 'waiting'}`} />

          {isSupabaseConfigured
            ? 'Supabase credentials detected'
            : 'Supabase configuration required'}
        </div>

        <div className="footer">
          Built for learners and educators.
        </div>
      </div>
    </main>
  )
}
