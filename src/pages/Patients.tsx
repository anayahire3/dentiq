import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { Search, UserPlus } from 'lucide-react'
import { PatientProfile } from './PatientProfile'

export const Patients = () => {
  const [searchPhone, setSearchPhone] = useState('')
  const [patients, setPatients] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null)
  // New Patient Form State
  const [showAddForm, setShowAddForm] = useState(false)
  const [newPatient, setNewPatient] = useState({ name: '', phone: '+91', gender: 'Other' })

  // Auto-load a few recent patients when the page opens
  useEffect(() => {
    fetchRecentPatients()
  }, [])

  const fetchRecentPatients = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5)
    
    if (data) setPatients(data)
    setLoading(false)
  }

  // Search by Phone
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchPhone.trim()) return fetchRecentPatients()
    
    setLoading(true)
    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .ilike('phone', `%${searchPhone}%`) // This allows partial phone matches
      .order('created_at', { ascending: false })

    if (error) setError(error.message)
    if (data) setPatients(data)
    setLoading(false)
  }

// Add a New Patient
  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // --- NEW VALIDATION LOGIC ---
    // This Regex checks if the string starts with +91 and is followed by EXACTLY 10 numbers (0-9)
    const phoneRegex = /^\+91\d{10}$/
    if (!phoneRegex.test(newPatient.phone)) {
      setError("Phone number must be exactly 10 digits after +91.")
      setLoading(false)
      return
    }
    // ----------------------------

    try {
      // 1. Get the current user's clinic_id
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase
        .from('clinic_members')
        .select('clinic_id')
        .eq('user_id', user?.id)
        .single()

      if (!member) throw new Error("Could not find your clinic.")

      // 2. Insert the patient
      const { data, error: insertError } = await supabase
        .from('patients')
        .insert({
          clinic_id: member.clinic_id,
          name: newPatient.name,
          phone: newPatient.phone,
          gender: newPatient.gender
        })
        .select()
        .single()

      if (insertError) throw insertError

      // 3. Success! Reset form and update list
      setShowAddForm(false)
      setNewPatient({ name: '', phone: '+91', gender: 'Other' })
      setPatients([data, ...patients]) 
      
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }
  if (selectedPatientId) {
    return <PatientProfile patientId={selectedPatientId} onBack={() => setSelectedPatientId(null)} />
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-brand-navy">Patients</h2>
        <Button variant="primary" onClick={() => setShowAddForm(!showAddForm)}>
          <UserPlus className="w-4 h-4 mr-2" />
          {showAddForm ? 'Cancel' : 'Add New Patient'}
        </Button>
      </div>

      {/* ADD NEW PATIENT FORM */}
      {showAddForm && (
        <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
          <h3 className="text-lg font-semibold text-brand-navy mb-4">Register New Patient</h3>
          {error && <p className="text-status-danger-text text-sm mb-4">{error}</p>}
          
          <form onSubmit={handleAddPatient} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Full Name</label>
              <input 
                required type="text" 
                value={newPatient.name} onChange={(e) => setNewPatient({...newPatient, name: e.target.value})}
                className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Mobile Number</label>
              <input 
                required 
                type="tel" 
                maxLength={13}
                placeholder="+919876543210"
                value={newPatient.phone} 
                onChange={(e) => setNewPatient({...newPatient, phone: e.target.value})}
                className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-darkslate mb-1">Gender</label>
              <select 
                value={newPatient.gender} onChange={(e) => setNewPatient({...newPatient, gender: e.target.value})}
                className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save Patient'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* SEARCH BAR */}
      <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
        <form onSubmit={handleSearch} className="flex gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
            <input 
              type="text" 
              placeholder="Search by phone number..."
              value={searchPhone}
              onChange={(e) => setSearchPhone(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue outline-none"
            />
          </div>
          <Button type="submit" variant="secondary">Search</Button>
        </form>

        {/* RESULTS TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-brand-border text-brand-slate text-sm">
                <th className="pb-3 font-medium">Name</th>
                <th className="pb-3 font-medium">Phone</th>
                <th className="pb-3 font-medium">Gender</th>
                <th className="pb-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr><td colSpan={4} className="py-8 text-center text-brand-slate">No patients found.</td></tr>
              ) : (
                patients.map(p => (
                  <tr key={p.id} className="border-b border-brand-border/50 hover:bg-brand-offwhite/50 transition-colors">
                    <td className="py-4 font-medium text-brand-navy">{p.name}</td>
                    <td className="py-4 text-brand-slate">{p.phone}</td>
                    <td className="py-4 text-brand-slate">{p.gender || '-'}</td>
                    <td className="py-4 text-right">
                      <Button variant="secondary" className="px-3 py-1 text-xs" onClick={() => setSelectedPatientId(p.id)}> View Profile</Button> 
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}