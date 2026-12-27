import { useState, useEffect } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { supabase } from './lib/supabase'
import { Button } from './components/ui/Button'

function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // Form states for inviting a clinic
  const [clinicName, setClinicName] = useState('')
  const [dentistEmail, setDentistEmail] = useState('')
  const [inviteStatus, setInviteStatus] = useState<{ loading: boolean; message: string; type: 'error' | 'success' | null }>({
    loading: false,
    message: '',
    type: null
  })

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

  const handleInviteClinic = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviteStatus({ loading: true, message: 'Inviting clinic safely...', type: null })

    // 1. Call our highly secure Edge Function!
    const { data, error } = await supabase.functions.invoke('invite-clinic', {
      body: { clinicName, dentistEmail }
    })

    // 2. Handle the result
    if (error) {
      setInviteStatus({ loading: false, message: `Function Error: ${error.message}`, type: 'error' })
    } else if (data.error) {
      setInviteStatus({ loading: false, message: data.error, type: 'error' })
    } else {
      setInviteStatus({ loading: false, message: `Success! ${clinicName} created and invite sent.`, type: 'success' })
      setClinicName('')
      setDentistEmail('')
    }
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
            <h1 className="text-3xl font-bold text-brand-navy">Welcome back</h1>
            <p className="text-brand-slate">Logged in as {session.user.email}</p>
          </div>
          <button 
            onClick={() => supabase.auth.signOut()}
            className="px-4 py-2 text-sm text-status-danger-text bg-status-danger-bg rounded-lg hover:opacity-80 transition-opacity"
          >
            Sign Out
          </button>
        </div>
        
        {/* PLATFORM OWNER TOOLS */}
        <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
          <h2 className="text-xl font-semibold text-brand-navy mb-4">Platform Owner Tools</h2>
          <p className="text-brand-slate mb-6">Use this secure portal to onboard new dental clinics.</p>

          <form onSubmit={handleInviteClinic} className="max-w-md space-y-4">
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Clinic Name</label>
              <input 
                type="text" 
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
                placeholder="e.g. Smile Dental Care"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Dentist (Admin) Email</label>
              <input 
                type="email" 
                required
                value={dentistEmail}
                onChange={(e) => setDentistEmail(e.target.value)}
                className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
                placeholder="dentist@clinic.com"
              />
            </div>

            <Button type="submit" variant="primary" disabled={inviteStatus.loading}>
              {inviteStatus.loading ? 'Processing...' : 'Create Clinic & Invite Dentist'}
            </Button>

            {inviteStatus.message && (
              <div className={`p-3 rounded-lg text-sm mt-4 ${
                inviteStatus.type === 'success' ? 'bg-status-success-bg text-status-success-text' : 'bg-status-danger-bg text-status-danger-text'
              }`}>
                {inviteStatus.message}
              </div>
            )}
          </form>
        </div>
      </div>
    </AppLayout>
  )
}

export default App