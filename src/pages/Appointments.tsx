import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus, User, UserPlus } from 'lucide-react'

export const Appointments = () => {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [appointments, setAppointments] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  const [patients, setPatients] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  
  // Modal State
  const [showModal, setShowModal] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [saving, setSaving] = useState(false)
  
  // Form State
  const [isWalkIn, setIsWalkIn] = useState(false)
  const [walkInForm, setWalkInForm] = useState({ name: '', phone: '+91', email: '' })
  const [form, setForm] = useState({
    patient_id: '',
    provider_id: '',
    start_time: '10:00',
    end_time: '10:30',
    reason: ''
  })

  useEffect(() => {
    loadDropdownData()
  }, [])

  useEffect(() => {
    loadAppointmentsForDate(selectedDate)
  }, [selectedDate])

  const loadDropdownData = async () => {
    const { data: provData } = await supabase.from('providers').select('id, name').eq('is_active', true)
    if (provData) setProviders(provData)

    const { data: patData } = await supabase.from('patients').select('id, name, phone, email').order('name')
    if (patData) setPatients(patData)
  }

  const loadAppointmentsForDate = async (date: Date) => {
    setLoading(true)
    const startOfDay = new Date(date)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(date)
    endOfDay.setHours(23, 59, 59, 999)

    const { data } = await supabase
      .from('appointments')
      .select(`
        id, start_time, end_time, status, reason, contact_email,
        patients ( name, phone ),
        providers ( name )
      `)
      .gte('start_time', startOfDay.toISOString())
      .lte('start_time', endOfDay.toISOString())
      .order('start_time', { ascending: true })

    if (data) setAppointments(data)
    setLoading(false)
  }

  const changeDate = (days: number) => {
    const newDate = new Date(selectedDate)
    newDate.setDate(newDate.getDate() + days)
    setSelectedDate(newDate)
  }

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setBookingError('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: member } = await supabase.from('clinic_members').select('clinic_id').eq('user_id', user?.id).single()
      if (!member) throw new Error("Clinic not found")

      let finalPatientId = form.patient_id
      let appointmentEmail = ''

      // Handle Walk-in Patient Creation
      if (isWalkIn) {
        const phoneRegex = /^\+91\d{10}$/
        if (!phoneRegex.test(walkInForm.phone)) {
          throw new Error("Phone number must be exactly 10 digits after +91.")
        }

        const { data: newPatient, error: patientError } = await supabase
          .from('patients')
          .insert({
            clinic_id: member.clinic_id,
            name: walkInForm.name,
            phone: walkInForm.phone,
            email: walkInForm.email || null,
            gender: 'Other'
          })
          .select()
          .single()

        if (patientError) throw new Error(`Failed to create walk-in: ${patientError.message}`)
        
        finalPatientId = newPatient.id
        appointmentEmail = walkInForm.email
        setPatients([...patients, newPatient])
        
      } else if (!finalPatientId) {
        throw new Error("Please select a patient.")
      } else {
        const existingPatient = patients.find(p => p.id === finalPatientId)
        if (existingPatient?.email) {
          appointmentEmail = existingPatient.email
        }
      }

      const startDateTime = new Date(selectedDate)
      const [startH, startM] = form.start_time.split(':')
      startDateTime.setHours(parseInt(startH), parseInt(startM), 0, 0)

      const endDateTime = new Date(selectedDate)
      const [endH, endM] = form.end_time.split(':')
      endDateTime.setHours(parseInt(endH), parseInt(endM), 0, 0)

      if (endDateTime <= startDateTime) {
        throw new Error("End time must be after start time")
      }

      const { error } = await supabase.from('appointments').insert({
        clinic_id: member.clinic_id,
        patient_id: finalPatientId,
        provider_id: form.provider_id,
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
        reason: form.reason,
        contact_email: appointmentEmail || null
      })

      if (error) {
        if (error.message.includes('prevent_double_booking') || error.message.includes('overlapping')) {
          throw new Error("Double Booking Blocked: This provider already has an appointment at this time.")
        }
        throw error
      }

      setShowModal(false)
      setIsWalkIn(false)
      setWalkInForm({ name: '', phone: '+91', email: '' })
      loadAppointmentsForDate(selectedDate)
      
    } catch (err: any) {
      setBookingError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // --- NEW: Update Status directly from the list ---
  const handleUpdateStatus = async (id: string, newStatus: string) => {
    setLoading(true)
    const { error } = await supabase.from('appointments').update({ status: newStatus }).eq('id', id)
    if (error) alert("Error updating status: " + error.message)
    loadAppointmentsForDate(selectedDate)
  }

  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-[12px] border border-brand-border shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => changeDate(-1)} className="p-2 hover:bg-brand-offwhite rounded-[8px] transition-colors border border-brand-border">
            <ChevronLeft className="w-5 h-5 text-brand-navy" />
          </button>
          
          <div className="flex items-center gap-2 min-w-[200px] justify-center">
            <CalendarIcon className="w-5 h-5 text-brand-techblue" />
            <h2 className="text-lg font-bold text-brand-navy">
              {selectedDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
            </h2>
          </div>

          <button onClick={() => changeDate(1)} className="p-2 hover:bg-brand-offwhite rounded-[8px] transition-colors border border-brand-border">
            <ChevronRight className="w-5 h-5 text-brand-navy" />
          </button>
          
          <button onClick={() => setSelectedDate(new Date())} className="text-sm font-semibold text-brand-techblue hover:underline ml-2">
            Today
          </button>
        </div>

        <Button variant="primary" onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4 mr-2" /> Book Appointment
        </Button>
      </div>

      {/* APPOINTMENTS LIST */}
      <div className="bg-white rounded-[12px] border border-brand-border shadow-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-brand-slate">Loading schedule...</div>
        ) : appointments.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-brand-offwhite rounded-full flex items-center justify-center mx-auto mb-4">
              <CalendarIcon className="w-8 h-8 text-brand-slate opacity-50" />
            </div>
            <h3 className="text-lg font-bold text-brand-navy mb-1">No appointments</h3>
            <p className="text-brand-slate">Your schedule is clear for this day.</p>
          </div>
        ) : (
          <div className="divide-y divide-brand-border">
            {appointments.map((apt) => (
              <div key={apt.id} className="p-4 hover:bg-brand-offwhite/50 transition-colors flex flex-col sm:flex-row gap-4 sm:items-center">
                
                <div className="flex-shrink-0 w-32 text-center sm:text-left">
                  <div className="font-bold text-brand-navy text-lg">{formatTime(apt.start_time)}</div>
                  <div className="text-xs font-medium text-brand-slate">to {formatTime(apt.end_time)}</div>
                </div>

                <div className="hidden sm:block w-1 h-12 bg-brand-techblue rounded-full"></div>

                <div className="flex-1">
                  <h4 className="text-lg font-bold text-brand-navy flex items-center gap-2">
                    <User className="w-4 h-4 text-brand-slate" /> 
                    {apt.patients?.name || 'Unknown Patient'}
                  </h4>
                  <div className="text-sm text-brand-slate mt-1 flex gap-4">
                    <span>{apt.patients?.phone}</span>
                    <span className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-brand-teal"></div>
                      Dr. {apt.providers?.name}
                    </span>
                  </div>
                  {apt.reason && <p className="text-sm text-brand-darkslate mt-2 italic">"{apt.reason}"</p>}
                </div>

                {/* NEW: Interactive Status Dropdown */}
                <div>
                  <select 
                    value={apt.status}
                    onChange={(e) => handleUpdateStatus(apt.id, e.target.value)}
                    className={`text-xs font-bold rounded-full px-3 py-1 border outline-none cursor-pointer appearance-none text-center ${
                      apt.status === 'Scheduled' ? 'bg-brand-offwhite text-brand-techblue border-brand-techblue/30' :
                      apt.status === 'Completed' ? 'bg-status-success-bg text-status-success-text border-green-200' :
                      apt.status === 'No-show' ? 'bg-status-danger-bg text-status-danger-text border-red-200' :
                      'bg-gray-100 text-gray-600 border-gray-200'
                    }`}
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Completed">Completed</option>
                    <option value="No-show">No-show</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                
              </div>
            ))}
          </div>
        )}
      </div>

      {/* BOOKING MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-brand-navy/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[16px] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-brand-border flex justify-between items-center bg-brand-offwhite">
              <h3 className="font-bold text-brand-navy text-lg">New Appointment</h3>
              <button onClick={() => { setShowModal(false); setIsWalkIn(false); }} className="text-brand-slate hover:text-brand-navy font-bold text-xl">&times;</button>
            </div>
            
            <form onSubmit={handleBook} className="p-5 space-y-4">
              {bookingError && (
                <div className="p-3 bg-status-danger-bg text-status-danger-text text-sm rounded-[8px] border border-red-200 font-medium">
                  {bookingError}
                </div>
              )}

              {!isWalkIn ? (
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Select Patient</label>
                  <select 
                    required={!isWalkIn} value={form.patient_id} onChange={e => setForm({...form, patient_id: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map(p => <option key={p.id} value={p.id}>{p.name} ({p.phone})</option>)}
                  </select>
                  <button type="button" onClick={() => setIsWalkIn(true)} className="text-xs text-brand-techblue mt-1 font-semibold flex items-center gap-1 hover:underline">
                    <UserPlus className="w-3 h-3" /> Quick Add Walk-In Patient
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-brand-offwhite border border-brand-border rounded-[8px] space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-sm text-brand-navy">New Walk-In Patient</h4>
                    <button type="button" onClick={() => setIsWalkIn(false)} className="text-xs text-brand-slate hover:text-brand-navy hover:underline">Cancel</button>
                  </div>
                  <input 
                    required type="text" placeholder="Full Name" value={walkInForm.name} onChange={e => setWalkInForm({...walkInForm, name: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] text-sm focus:ring-2 focus:ring-brand-techblue outline-none"
                  />
                  <input 
                    required type="tel" maxLength={13} placeholder="+919876543210" value={walkInForm.phone} onChange={e => setWalkInForm({...walkInForm, phone: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] text-sm focus:ring-2 focus:ring-brand-techblue outline-none"
                  />
                  <input 
                    type="email" placeholder="Email Address (Optional)" value={walkInForm.email} onChange={e => setWalkInForm({...walkInForm, email: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] text-sm focus:ring-2 focus:ring-brand-techblue outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-1">Select Provider</label>
                <select 
                  required value={form.provider_id} onChange={e => setForm({...form, provider_id: e.target.value})}
                  className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                >
                  <option value="">-- Choose Doctor --</option>
                  {providers.map(p => <option key={p.id} value={p.id}>Dr. {p.name}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Start Time</label>
                  <input 
                    required type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">End Time</label>
                  <input 
                    required type="time" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})}
                    className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-1">Reason (Optional)</label>
                <input 
                  type="text" placeholder="e.g. Routine checkup" value={form.reason} onChange={e => setForm({...form, reason: e.target.value})}
                  className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <Button variant="secondary" type="button" onClick={() => { setShowModal(false); setIsWalkIn(false); }}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Booking...' : 'Confirm Booking'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}