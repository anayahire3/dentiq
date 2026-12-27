import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'

export const Settings = () => {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [clinic, setClinic] = useState<any>(null)
  const [userRole, setUserRole] = useState<string>('')

  useEffect(() => {
    loadClinicSettings()
  }, [])

  const loadClinicSettings = async () => {
    try {
      // 1. Get the current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // 2. Find their role and which clinic they belong to
      const { data: memberData } = await supabase
        .from('clinic_members')
        .select('clinic_id, role')
        .eq('user_id', user.id)
        .single()

      if (memberData) {
        setUserRole(memberData.role)
        
        // 3. Load the actual clinic details
        const { data: clinicData } = await supabase
          .from('clinics')
          .select('*')
          .eq('id', memberData.clinic_id)
          .single()
          
        setClinic(clinicData)
      }
    } catch (error) {
      console.error("Error loading settings", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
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

    if (error) {
      setMessage(`Error: ${error.message}`)
    } else {
      setMessage('Settings saved successfully!')
    }
    setSaving(false)
  }

  if (loading) return <div>Loading settings...</div>
  if (!clinic) return <div>No clinic found. Please contact support.</div>

  // SECURITY UI CHECK: If they are a receptionist, show them a read-only message
  if (userRole !== 'dentist' && userRole !== 'platform_owner') {
    return (
      <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card text-center">
        <h2 className="text-xl font-semibold text-brand-navy mb-2">Access Denied</h2>
        <p className="text-brand-slate">Only Dentists (Clinic Admins) can modify clinic settings.</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl bg-white border border-brand-border rounded-[12px] shadow-card p-6">
      <h2 className="text-2xl font-bold text-brand-navy mb-6">General Settings</h2>
      
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-brand-darkslate mb-1">Clinic Name</label>
          <input 
            type="text" 
            required
            value={clinic.name || ''}
            onChange={(e) => setClinic({...clinic, name: e.target.value})}
            className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-darkslate mb-1">Public Phone Number</label>
          <input 
            type="tel" 
            value={clinic.phone || ''}
            onChange={(e) => setClinic({...clinic, phone: e.target.value})}
            placeholder="+91..."
            className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-darkslate mb-1">Clinic Address</label>
          <textarea 
            rows={3}
            value={clinic.address || ''}
            onChange={(e) => setClinic({...clinic, address: e.target.value})}
            className="w-full px-4 py-2 rounded-[8px] border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-brand-darkslate mb-1">Default Appointment Length (Minutes)</label>
          <select 
            value={clinic.default_slot_length_minutes || 30}
            onChange={(e) => setClinic({...clinic, default_slot_length_minutes: parseInt(e.target.value)})}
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
  )
}