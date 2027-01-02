import { useState, useEffect } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Appointments } from './pages/Appointments'
import { Patients } from './pages/Patients'
import { Settings } from './pages/Settings'
import { PlatformAdmin } from './pages/PlatformAdmin'
import { supabase } from './lib/supabase'
import { Button } from './components/ui/Button'

function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentView, setCurrentView] = useState<'dashboard' | 'settings' | 'patients' | 'appointments' | 'account' | 'admin'>('dashboard')
  
  // NEW: We now track two separate roles!
  const [isOwner, setIsOwner] = useState(false)
  const [hasClinic, setHasClinic] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      if (session?.user) await checkUserRoles(session.user.id)
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      if (session?.user) await checkUserRoles(session.user.id)
      else {
        setIsOwner(false)
        setHasClinic(false)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Smart function to figure out exactly who is logging in
  const checkUserRoles = async (userId: string) => {
    let ownerFlag = false
    let clinicFlag = false

    // 1. Are they a Platform Owner?
    const { data: adminData } = await supabase.from('platform_admins').select('id').eq('id', userId).maybeSingle()
    if (adminData) ownerFlag = true

    // 2. Do they work at a clinic?
    const { data: clinicData } = await supabase.from('clinic_members').select('id').eq('user_id', userId).maybeSingle()
    if (clinicData) clinicFlag = true

    setIsOwner(ownerFlag)
    setHasClinic(clinicFlag)

    // 3. Smart Routing: If they are ONLY an owner, force them to the Admin screen!
    if (ownerFlag && !clinicFlag) {
      setCurrentView('admin')
    } else {
      setCurrentView('dashboard')
    }
    
    setLoading(false)
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    window.location.reload()
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-brand-offwhite">Loading...</div>
  if (!session) return <Login onLogin={() => {}} />

  return (
    // NEW: We pass `hasClinic` to the layout so it knows which buttons to hide!
    <AppLayout currentView={currentView} onNavigate={setCurrentView} isOwner={isOwner} hasClinic={hasClinic}>
      <div className="space-y-6 animate-in fade-in duration-300">
        
        {currentView === 'dashboard' && <Dashboard />}
        {currentView === 'appointments' && <Appointments />}
        {currentView === 'patients' && <Patients />}
        {currentView === 'settings' && <Settings />}
        {currentView === 'admin' && <PlatformAdmin />}

        {currentView === 'account' && (
          <div className="max-w-2xl bg-white border border-brand-border rounded-[12px] shadow-card p-6">
            <h2 className="text-2xl font-bold text-brand-navy mb-6">My Account</h2>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-2">Registered Email Address</label>
                <div className="p-3 bg-brand-offwhite border border-brand-border rounded-[8px] text-brand-navy font-medium">
                  {session.user.email}
                </div>
              </div>
              <div className="pt-6 border-t border-brand-border">
                <h3 className="text-sm font-bold text-brand-navy mb-4">Session Management</h3>
                <Button variant="danger" onClick={handleSignOut}>Sign Out of Dentiq</Button>
              </div>
            </div>
          </div>
        )}

      </div>
    </AppLayout>
  )
}

export default App