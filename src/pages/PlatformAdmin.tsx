import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { User, Users, Calendar, Activity, PauseCircle, PlayCircle, Plus, AlertTriangle, Search, Mail } from 'lucide-react'

export const PlatformAdmin = () => {
  const [clinics, setClinics] = useState<any[]>([])
  const [stats, setStats] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [isOwner, setIsOwner] = useState(false)

  // Search State
  const [searchQuery, setSearchQuery] = useState('')

  // New Clinic Form State
  const [showNewForm, setShowNewForm] = useState(false)
  const [clinicName, setClinicName] = useState('')
  const [dentistEmail, setDentistEmail] = useState('')
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState({ text: '', type: '' })

  useEffect(() => {
    checkAccessAndLoad()
  }, [])

  const checkAccessAndLoad = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: adminData } = await supabase.from('platform_admins').select('id').eq('id', user.id).single()
    
    if (adminData) {
      setIsOwner(true)
      loadClinics()
    } else {
      setLoading(false)
    }
  }

  const loadClinics = async () => {
    setLoading(true)
    const { data } = await supabase.from('clinics').select('*').order('created_at', { ascending: false })
    if (data) {
      setClinics(data)
      const statsObj: Record<string, any> = {}
      for (const c of data) {
        const { data: usage } = await supabase.rpc('get_clinic_usage_stats', { target_clinic_id: c.id })
        if (usage) statsObj[c.id] = usage
      }
      setStats(statsObj)
    }
    setLoading(false)
  }

  const handleInviteClinic = async (e: React.FormEvent) => {
    e.preventDefault()
    setProcessing(true)
    setMessage({ text: 'Provisioning clinic & inviting dentist...', type: 'loading' })

    const { data, error } = await supabase.functions.invoke('invite-clinic', {
      body: { clinicName, dentistEmail }
    })

    if (error || data?.error) {
      setMessage({ text: error?.message || data?.error, type: 'error' })
    } else {
      setMessage({ text: `Success! ${clinicName} created.`, type: 'success' })
      setClinicName('')
      setDentistEmail('')
      setShowNewForm(false)
      loadClinics()
    }
    setProcessing(false)
    setTimeout(() => setMessage({ text: '', type: '' }), 5000)
  }

  const toggleClinicStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active'
    if (!window.confirm(`Are you sure you want to change this clinic to ${newStatus.toUpperCase()}?`)) return
    
    await supabase.from('clinics').update({ status: newStatus }).eq('id', id)
    loadClinics()
  }

  // NEW: Search Filter Logic
  const filteredClinics = clinics.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (c.contact_email && c.contact_email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (c.id.includes(searchQuery))
  )

  if (loading) return <div className="p-8 text-center">Loading Owner Dashboard...</div>
  
  if (!isOwner) return (
    <div className="p-8 text-center bg-white rounded-[12px] shadow-card border border-brand-border">
      <AlertTriangle className="w-12 h-12 text-status-danger-text mx-auto mb-4" />
      <h2 className="text-2xl font-bold text-brand-navy">Access Denied</h2>
      <p className="text-brand-slate mt-2">This area is strictly restricted to Dentiq Platform Owners.</p>
    </div>
  )

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      <div className="flex justify-between items-center bg-brand-navy p-6 rounded-[12px] text-white shadow-card">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="w-6 h-6 text-brand-teal" /> 
            Platform Owner Dashboard
          </h2>
          <p className="text-brand-offwhite/80 mt-1">Manage tenants, track usage, and provision new clinics.</p>
        </div>
        <Button variant="secondary" onClick={() => setShowNewForm(!showNewForm)} className="border-none font-bold">
          <Plus className="w-4 h-4 mr-2" /> {showNewForm ? 'Cancel' : 'Provision New Clinic'}
        </Button>
      </div>

      {message.text && (
        <div className={`p-4 rounded-[8px] font-medium ${message.type === 'error' ? 'bg-status-danger-bg text-status-danger-text' : 'bg-status-success-bg text-status-success-text'}`}>
          {message.text}
        </div>
      )}

      {/* NEW CLINIC FORM */}
      {showNewForm && (
        <div className="bg-white p-6 rounded-[12px] border border-brand-border shadow-card mb-6 animate-in slide-in-from-top-4 duration-300">
          <h3 className="font-bold text-brand-navy text-lg mb-4">Provision New Tenant</h3>
          <form onSubmit={handleInviteClinic} className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Clinic Name</label>
              <input required type="text" value={clinicName} onChange={e => setClinicName(e.target.value)} className="w-full p-2 border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Dentist (Admin) Email</label>
              <input required type="email" value={dentistEmail} onChange={e => setDentistEmail(e.target.value)} className="w-full p-2 border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" disabled={processing}>{processing ? 'Provisioning...' : 'Create Clinic & Send Invite'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* NEW: SEARCH BAR */}
      <div className="relative max-w-md">
        <Search className="w-5 h-5 absolute left-3 top-2.5 text-brand-slate" />
        <input 
          type="text" 
          placeholder="Search by clinic name, email, or ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none shadow-sm"
        />
      </div>

      {/* CLINICS LIST */}
      <div className="grid grid-cols-1 gap-4">
        {filteredClinics.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-[12px] border border-brand-border shadow-sm text-brand-slate">
            No clinics match your search.
          </div>
        ) : (
          filteredClinics.map(clinic => (
            <div key={clinic.id} className={`bg-white border rounded-[12px] shadow-sm p-6 ${clinic.status === 'paused' ? 'border-status-danger-text/30 bg-red-50/50' : 'border-brand-border'}`}>
              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold text-brand-navy">{clinic.name}</h3>
                    <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded-full tracking-wider ${clinic.status === 'active' ? 'bg-status-success-bg text-status-success-text' : 'bg-status-danger-bg text-status-danger-text'}`}>
                      {clinic.status}
                    </span>
                  </div>
                  
                  {/* NEW: Display Email securely */}
                  {clinic.contact_email && (
                    <p className="text-sm font-medium text-brand-techblue mt-2 flex items-center gap-1">
                      <Mail className="w-4 h-4" /> {clinic.contact_email}
                    </p>
                  )}
                  
                  <p className="text-xs text-brand-slate font-mono mt-2">Tenant ID: {clinic.id}</p>
                </div>

                <div className="flex flex-wrap gap-4 items-center">
                  <div className="flex items-center gap-2 bg-brand-offwhite px-3 py-2 rounded-[8px] border border-brand-border">
                    <Users className="w-4 h-4 text-brand-slate" />
                    <div className="text-center">
                      <div className="text-xs text-brand-slate font-medium uppercase">Staff</div>
                      <div className="font-bold text-brand-navy leading-none">{stats[clinic.id]?.staff || 0}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 bg-brand-offwhite px-3 py-2 rounded-[8px] border border-brand-border">
                    <User className="w-4 h-4 text-brand-slate" />
                    <div className="text-center">
                      <div className="text-xs text-brand-slate font-medium uppercase">Patients</div>
                      <div className="font-bold text-brand-navy leading-none">{stats[clinic.id]?.patients || 0}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 bg-brand-offwhite px-3 py-2 rounded-[8px] border border-brand-border">
                    <Calendar className="w-4 h-4 text-brand-slate" />
                    <div className="text-center">
                      <div className="text-xs text-brand-slate font-medium uppercase">Apts</div>
                      <div className="font-bold text-brand-navy leading-none">{stats[clinic.id]?.appointments || 0}</div>
                    </div>
                  </div>

                  <Button 
                    variant="secondary" 
                    className={`ml-4 ${clinic.status === 'active' ? 'text-status-danger-text hover:bg-red-50 border-red-200' : 'text-status-success-text hover:bg-green-50 border-green-200'}`}
                    onClick={() => toggleClinicStatus(clinic.id, clinic.status)}
                  >
                    {clinic.status === 'active' ? <><PauseCircle className="w-4 h-4 mr-2" /> Pause</> : <><PlayCircle className="w-4 h-4 mr-2" /> Reactivate</>}
                  </Button>
                </div>

              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}