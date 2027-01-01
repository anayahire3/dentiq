import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { CheckCircle, XCircle, Calendar, User, Phone, Mail, ClipboardList } from 'lucide-react'

export const Dashboard = () => {
  const [requests, setRequests] = useState<any[]>([])
  const [followUps, setFollowUps] = useState<any[]>([]) // NEW STATE
  const [loading, setLoading] = useState(true)
  
  const [showApproveModal, setShowApproveModal] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<any>(null)
  const [providers, setProviders] = useState<any[]>([])
  const [matchingPatients, setMatchingPatients] = useState<any[]>([])
  const [approvalForm, setApprovalForm] = useState({ provider_id: '', patient_action: 'new' })
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: member } = await supabase.from('clinic_members').select('clinic_id').eq('user_id', user.id).single()
    if (!member) return

    // 1. Load Requests
    const { data: reqData } = await supabase.from('booking_requests').select('*').eq('clinic_id', member.clinic_id).eq('status', 'pending').order('created_at', { ascending: true })
    if (reqData) setRequests(reqData)

    // 2. Load Follow-Ups (NEW!)
    const { data: followData } = await supabase.from('follow_ups').select('*, patients(name, phone)').eq('clinic_id', member.clinic_id).eq('status', 'pending').order('due_date', { ascending: true })
    if (followData) setFollowUps(followData)

    // 3. Load Providers
    const { data: provData } = await supabase.from('providers').select('id, name').eq('clinic_id', member.clinic_id).eq('is_active', true)
    if (provData) setProviders(provData)

    setLoading(false)
  }

  // --- APPROVAL LOGIC (Unchanged) ---
  const openApproveModal = async (req: any) => {
    setSelectedRequest(req)
    setProcessing(true)
    const { data: matches } = await supabase.from('patients').select('id, name, phone').eq('clinic_id', req.clinic_id).eq('phone', req.phone)
    setMatchingPatients(matches || [])
    setApprovalForm({ provider_id: '', patient_action: matches && matches.length === 1 ? matches[0].id : 'new' })
    setProcessing(false)
    setShowApproveModal(true)
  }

  const handleApproveConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    setProcessing(true)
    try {
      let finalPatientId = approvalForm.patient_action
      if (finalPatientId === 'new') {
        const { data: newPat, error: patErr } = await supabase.from('patients').insert({
          clinic_id: selectedRequest.clinic_id, name: selectedRequest.name, phone: selectedRequest.phone, email: selectedRequest.email, gender: 'Other'
        }).select().single()
        if (patErr) throw patErr
        finalPatientId = newPat.id
      }
      const startDateTime = new Date(`${selectedRequest.preferred_date}T${selectedRequest.preferred_time}`)
      const endDateTime = new Date(startDateTime.getTime() + 30 * 60000)
      const { error: aptErr } = await supabase.from('appointments').insert({
        clinic_id: selectedRequest.clinic_id, patient_id: finalPatientId, provider_id: approvalForm.provider_id, start_time: startDateTime.toISOString(), end_time: endDateTime.toISOString(), contact_email: selectedRequest.email, reason: 'Online Booking Request'
      })
      if (aptErr) throw aptErr
      await supabase.from('booking_requests').update({ status: 'approved' }).eq('id', selectedRequest.id)
      setShowApproveModal(false)
      loadDashboardData()
    } catch (error: any) {
      alert("Error approving request: " + error.message)
    } finally {
      setProcessing(false)
    }
  }

  const handleDecline = async (id: string) => {
    if (!window.confirm("Are you sure you want to decline this request?")) return
    await supabase.from('booking_requests').update({ status: 'declined' }).eq('id', id)
    loadDashboardData()
  }

  // --- NEW: COMPLETE FOLLOW UP ---
  const handleCompleteFollowUp = async (id: string) => {
    await supabase.from('follow_ups').update({ status: 'completed' }).eq('id', id)
    loadDashboardData()
  }

  const formatTime = (timeString: string) => {
    const [h, m] = timeString.split(':')
    const date = new Date()
    date.setHours(parseInt(h), parseInt(m))
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  if (loading) return <div className="flex justify-center p-8">Loading Dashboard...</div>

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* PENDING REQUESTS SECTION */}
      <div className="bg-white border border-brand-border rounded-[12px] shadow-card p-6">
        <h2 className="text-xl font-bold text-brand-navy mb-4 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-brand-techblue" />
          Pending Online Requests ({requests.length})
        </h2>
        
        {requests.length === 0 ? (
          <div className="p-4 text-center bg-brand-offwhite rounded-[8px] border border-brand-border border-dashed">
            <p className="text-brand-slate text-sm font-medium">You're all caught up! No pending booking requests.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {requests.map(req => (
              <div key={req.id} className="border border-brand-border rounded-[8px] p-4 bg-brand-offwhite flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-brand-navy text-lg">{req.name}</h3>
                  <div className="text-sm text-brand-slate mt-2 space-y-1">
                    <p className="flex items-center gap-2"><Phone className="w-4 h-4" /> {req.phone}</p>
                    {req.email && <p className="flex items-center gap-2"><Mail className="w-4 h-4" /> {req.email}</p>}
                    <p className="flex items-center gap-2 mt-2 pt-2 border-t border-brand-border">
                      <Calendar className="w-4 h-4 text-brand-techblue" /> 
                      <span className="font-bold text-brand-navy">
                        {new Date(req.preferred_date).toLocaleDateString()} at {formatTime(req.preferred_time)}
                      </span>
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2 mt-4 pt-4 border-t border-brand-border">
                  <Button variant="primary" className="flex-1 bg-status-success-bg text-status-success-text hover:bg-green-200 border border-green-200" onClick={() => openApproveModal(req)}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Approve
                  </Button>
                  <Button variant="secondary" className="flex-1 text-status-danger-text hover:bg-red-50 border-red-200" onClick={() => handleDecline(req.id)}>
                    <XCircle className="w-4 h-4 mr-2" /> Decline
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FOLLOW-UPS SECTION (NEW!) */}
      <div className="bg-white border border-brand-border rounded-[12px] shadow-card p-6">
        <h2 className="text-xl font-bold text-brand-navy mb-4 flex items-center gap-2">
          <ClipboardList className="w-6 h-6 text-brand-teal" />
          Follow-up Tasks ({followUps.length})
        </h2>

        {followUps.length === 0 ? (
          <div className="p-4 text-center bg-brand-offwhite rounded-[8px] border border-brand-border border-dashed">
            <p className="text-brand-slate text-sm font-medium">No pending follow-ups today.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {followUps.map(task => (
              <div key={task.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-brand-border rounded-[8px] hover:bg-brand-offwhite transition-colors">
                <div>
                  <h4 className="font-bold text-brand-navy text-md">{task.patients?.name} <span className="text-brand-slate font-medium text-sm ml-2">{task.patients?.phone}</span></h4>
                  <p className="text-sm text-brand-darkslate mt-1 font-medium bg-red-100 text-red-800 inline-block px-2 py-1 rounded">
                    {task.reason}
                  </p>
                  <p className="text-xs text-brand-slate mt-2">Due Date: {new Date(task.due_date).toLocaleDateString()}</p>
                </div>
                <div className="mt-3 sm:mt-0">
                  <Button variant="secondary" onClick={() => handleCompleteFollowUp(task.id)}>
                    <CheckCircle className="w-4 h-4 mr-2 text-status-success-text" /> Mark Completed
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* APPROVAL MODAL (Unchanged) */}
      {showApproveModal && selectedRequest && (
        <div className="fixed inset-0 bg-brand-navy/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[16px] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-brand-border bg-brand-offwhite">
              <h3 className="font-bold text-brand-navy text-lg">Approve Appointment</h3>
              <p className="text-sm text-brand-slate">For {selectedRequest.name}</p>
            </div>
            
            <form onSubmit={handleApproveConfirm} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-1 flex items-center gap-2">
                  <User className="w-4 h-4" /> Patient Record
                </label>
                <select 
                  value={approvalForm.patient_action} 
                  onChange={e => setApprovalForm({...approvalForm, patient_action: e.target.value})}
                  className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                >
                  {matchingPatients.length > 0 && (
                    <optgroup label="Matching Phone Numbers Found:">
                      {matchingPatients.map(p => (
                        <option key={p.id} value={p.id}>Link to existing: {p.name}</option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Create New:">
                    <option value="new">Create new patient profile for "{selectedRequest.name}"</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-1">Assign to Doctor</label>
                <select 
                  required value={approvalForm.provider_id} onChange={e => setApprovalForm({...approvalForm, provider_id: e.target.value})}
                  className="w-full p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none"
                >
                  <option value="">-- Choose Doctor --</option>
                  {providers.map(p => <option key={p.id} value={p.id}>Dr. {p.name}</option>)}
                </select>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <Button variant="secondary" type="button" onClick={() => setShowApproveModal(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={processing}>{processing ? 'Processing...' : 'Confirm & Book'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}