import { useState, useEffect } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { Settings } from './pages/Settings'
import { Patients } from './pages/Patients' // <-- I added the missing import here!
import { supabase } from './lib/supabase'

function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentView, setCurrentView] = useState<'dashboard' | 'settings' | 'patients'>('dashboard')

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
    window.location.reload()
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-brand-offwhite">Loading...</div>
  if (!session) return <Login onLogin={() => {}} />

  return (
    <AppLayout>
      <div className="space-y-6">
        
        {/* Header & Basic Navigation */}
        <div className="flex justify-between items-center bg-white p-4 rounded-[12px] border border-brand-border shadow-sm">
          <div className="flex space-x-4">
            <button 
              onClick={() => setCurrentView('dashboard')}
              className={`font-semibold transition-colors ${currentView === 'dashboard' ? 'text-brand-techblue' : 'text-brand-slate hover:text-brand-navy'}`}
            >
              Dashboard
            </button>
            <button 
              onClick={() => setCurrentView('settings')}
              className={`font-semibold transition-colors ${currentView === 'settings' ? 'text-brand-techblue' : 'text-brand-slate hover:text-brand-navy'}`}
            >
              Settings
            </button>
            <button 
              onClick={() => setCurrentView('patients')}
              className={`font-semibold transition-colors ${currentView === 'patients' ? 'text-brand-techblue' : 'text-brand-slate hover:text-brand-navy'}`}
            >
              Patients     
            </button>
          </div>
          
          <div className="flex items-center space-x-4">
            <span className="text-sm text-brand-slate hidden md:inline">Logged in as {session.user.email}</span>
            <button 
              onClick={handleSignOut}
              className="px-4 py-2 text-sm text-status-danger-text bg-status-danger-bg rounded-[8px] hover:opacity-80 transition-opacity font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
        
        {/* Dynamic Content Rendering */}
        {currentView === 'dashboard' && (
          <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
            <h2 className="text-xl font-semibold text-brand-navy mb-4">Your Dashboard</h2>
            <p className="text-brand-slate">Welcome back to Dentiq.</p>
          </div>
        )}

        {currentView === 'settings' && <Settings />}
        {currentView === 'patients' && <Patients />}

      </div>
    </AppLayout>
  )
}

export default App