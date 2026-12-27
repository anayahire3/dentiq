import { useState, useEffect } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { supabase } from './lib/supabase'

function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    window.location.reload() // This instantly wipes React's temporary memory!
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-brand-offwhite">Loading...</div>
  }

  if (!session) {
    return <Login onLogin={() => {}} />
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-brand-navy">Welcome to Dentiq</h1>
            <p className="text-brand-slate">Logged in as {session.user.email}</p>
          </div>
          <button 
            onClick={handleSignOut}
            className="px-4 py-2 text-sm text-status-danger-text bg-status-danger-bg rounded-[8px] hover:opacity-80 transition-opacity font-semibold"
          >
            Sign Out
          </button>
        </div>
        
        <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
          <h2 className="text-xl font-semibold text-brand-navy mb-4">Your Dashboard</h2>
          <p className="text-brand-slate">
            The security Iron Wall is active. You are securely isolated in your clinic workspace.
          </p>
        </div>
      </div>
    </AppLayout>
  )
}

export default App