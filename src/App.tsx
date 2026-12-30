import { useState, useEffect } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { Settings } from './pages/Settings'
import { Patients } from './pages/Patients'
import { supabase } from './lib/supabase'
import { Button } from './components/ui/Button'
import { Appointments } from './pages/Appointments' // <-- Add this!

function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentView, setCurrentView] = useState<'dashboard' | 'settings' | 'patients' | 'appointments' | 'account'>('dashboard')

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
    <AppLayout currentView={currentView} onNavigate={setCurrentView}>
      <div className="space-y-6 animate-in fade-in duration-300">
        
        {/* Dynamic Content Rendering */}
        {currentView === 'dashboard' && (
          <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
            <h2 className="text-xl font-bold text-brand-navy mb-4">Your Dashboard</h2>
            <p className="text-brand-slate">Welcome back to Dentiq. Overview features coming soon.</p>
          </div>
        )}

        {currentView === 'appointments' && <Appointments />}

        {currentView === 'settings' && <Settings />}
        {currentView === 'patients' && <Patients />}

        {/* NEW MY ACCOUNT PAGE */}
        {currentView === 'account' && (
          <div className="max-w-2xl bg-white border border-brand-border rounded-[12px] shadow-card p-6">
            <h2 className="text-2xl font-bold text-brand-navy mb-6">My Account</h2>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-2">Registered Email Address</label>
                <div className="p-3 bg-brand-offwhite border border-brand-border rounded-[8px] text-brand-navy font-medium">
                  {session.user.email}
                </div>
                <p className="text-xs text-brand-slate mt-2">
                  This email is tied to your clinic. To change it, please contact the Dentiq platform administrator.
                </p>
              </div>
              
              <div className="pt-6 border-t border-brand-border">
                <h3 className="text-sm font-bold text-brand-navy mb-4">Session Management</h3>
                <Button variant="danger" onClick={handleSignOut}>
                  Sign Out of Dentiq
                </Button>
              </div>
            </div>
          </div>
        )}

      </div>
    </AppLayout>
  )
}

export default App