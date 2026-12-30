import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { UserPlus, User } from 'lucide-react'

export const Settings = () => {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [clinic, setClinic] = useState<any>(null)
  const [userRole, setUserRole] = useState<string>('')
  
  // Provider States
  const [providers, setProviders] = useState<any[]>([])
  const [newProvider, setNewProvider] = useState({ name: '', title: '' })
  const [addingProvider, setAddingProvider] = useState(false)

  useEffect(() => {
    loadClinicSettings()
  }, [])

  const loadClinicSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: memberData } = await supabase
        .from('clinic_members')
        .select('clinic_id, role')
        .eq('user_id', user.id)
        .single()

      if (memberData) {
        setUserRole(memberData.role)
        
        // Load Clinic Details
        const { data: clinicData } = await supabase
          .from('clinics')
          .select('*')
          .eq('id', memberData.clinic_id)
          .single()
        setClinic(clinicData)

        // Load Providers
        const { data: provData } = await supabase
          .from('providers')
          .select('*')
          .eq('clinic_id', memberData.clinic_id)
          .order('created_at', { ascending: true })
        if (provData) setProviders(provData)
      }
    } catch (error) {
      console.error("Error loading settings", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')

    const { error } = await supabase
      .from('clinics')
      .update({
        name: clinic.name,
        phone: clinic.phone,
        address: clinic.address,
        default_slot_length_minutes: clinic.default_slot_length_minutes
      })
      .eq('id', clinic.id)

    if (error) setMessage(`Error: ${error.message}`)
    else setMessage('General settings saved successfully!')
    
    setSaving(false)
    setTimeout(() => setMessage(''), 3000)
  }

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProvider.name.trim()) return
    setAddingProvider(true)

    const { data, error } = await supabase
      .from('providers')
      .insert({
        clinic_id: clinic.id,
        name: newProvider.name,
        title: newProvider.title
      })
      .select()
      .single()

    if (!error && data) {
      setProviders([...providers, data])
      setNewProvider({ name: '', title: '' }) // reset form
    }
    setAddingProvider(false)
  }

  if (loading) return <div className="p-8 flex justify-center">Loading settings...</div>
  if (!clinic) return <div className="p-8 flex justify-center">No clinic found. Please contact support.</div>

  if (userRole !== 'dentist' && userRole !== 'platform_owner') {
    return (
      <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card text-center">
        <h2 className="text-xl font-semibold text-brand-navy mb-2">Access Denied</h2>
        <p className="text-brand-slate">Only Dentists (Clinic Admins) can modify clinic settings.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* GENERAL SETTINGS CARD */}
      <div className="max-w-2xl bg-white border border-brand-border rounded-[12px] shadow-card p-6">
        <h2 className="text-2xl font-bold text-brand-navy mb-6">General Settings</h2>
        
        <form onSubmit={handleSaveGeneral} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-brand-darkslate mb-1">Clinic Name</label>
            <input 
              type="text" required value={clinic.name || ''} onChange={(e) => setClinic({...clinic, name: e.target.value})}
              className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brand-darkslate mb-1">Public Phone Number</label>
            <input 
              type="tel" value={clinic.phone || ''} onChange={(e) => setClinic({...clinic, phone: e.target.value})} placeholder="+91..."
              className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brand-darkslate mb-1">Default Appointment Length (Minutes)</label>
            <select 
              value={clinic.default_slot_length_minutes || 30} onChange={(e) => setClinic({...clinic, default_slot_length_minutes: parseInt(e.target.value)})}
              className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
            >
              <option value={15}>15 Minutes</option>
              <option value={30}>30 Minutes</option>
              <option value={45}>45 Minutes</option>
              <option value={60}>1 Hour</option>
            </select>
          </div>

          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>

          {message && (
            <div className="mt-4 p-3 bg-brand-offwhite text-brand-navy rounded-[8px] text-sm font-medium border border-brand-border">
              {message}
            </div>
          )}
        </form>
      </div>

      {/* PROVIDERS CARD */}
      <div className="max-w-2xl bg-white border border-brand-border rounded-[12px] shadow-card p-6">
        <h2 className="text-2xl font-bold text-brand-navy mb-6">Team & Providers</h2>
        
        <div className="space-y-4 mb-6">
          {providers.length === 0 ? (
            <p className="text-brand-slate text-sm p-4 bg-brand-offwhite rounded-[8px] border border-brand-border border-dashed text-center">
              No providers added yet.
            </p>
          ) : (
            providers.map(p => (
              <div key={p.id} className="flex justify-between items-center p-3 border border-brand-border rounded-[8px]">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-brand-offwhite rounded-full"><User className="w-5 h-5 text-brand-techblue" /></div>
                  <div>
                    <p className="font-bold text-brand-navy">Dr. {p.name}</p>
                    <p className="text-xs text-brand-slate">{p.title || 'General Dentist'}</p>
                  </div>
                </div>
                <span className="px-2 py-1 bg-status-success-bg text-status-success-text text-xs rounded-full font-bold">Active</span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddProvider} className="p-4 bg-brand-offwhite border border-brand-border rounded-[8px] space-y-3">
          <h3 className="font-bold text-brand-navy text-sm">Add New Provider</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <input 
                type="text" required placeholder="Name (e.g. Rahul Sharma)" value={newProvider.name} onChange={e => setNewProvider({...newProvider, name: e.target.value})}
                className="w-full px-3 py-2 text-sm rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
              />
            </div>
            <div>
              <input 
                type="text" placeholder="Title (e.g. Orthodontist)" value={newProvider.title} onChange={e => setNewProvider({...newProvider, title: e.target.value})}
                className="w-full px-3 py-2 text-sm rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit" variant="secondary" disabled={addingProvider}>
              <UserPlus className="w-4 h-4 mr-2" />
              {addingProvider ? 'Adding...' : 'Add Provider'}
            </Button>
          </div>
        </form>
      </div>

    </div>
  )
}