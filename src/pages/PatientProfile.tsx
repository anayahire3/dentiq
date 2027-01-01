import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { ArrowLeft, AlertTriangle, ClipboardList, Activity, Plus, CheckCircle2, RotateCcw } from 'lucide-react'

interface PatientProfileProps {
  patientId: string;
  onBack: () => void;
}

export const PatientProfile = ({ patientId, onBack }: PatientProfileProps) => {
  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState('')
  
  // Data states
  const [patient, setPatient] = useState<any>(null)
  const [medHistory, setMedHistory] = useState<any>(null)
  const [notes, setNotes] = useState<any[]>([])
  const [treatments, setTreatments] = useState<any[]>([])

  // Edit states
  const [isEditingHistory, setIsEditingHistory] = useState(false)
  const [historyForm, setHistoryForm] = useState({ allergies: '', medical_conditions: '', current_medications: '', treatment_plan: '' })
  const [newNote, setNewNote] = useState('')
  
  // Treatment State
  const [showNewTreatment, setShowNewTreatment] = useState(false)
  const [treatmentForm, setTreatmentForm] = useState({ procedure_name: '', total_sittings: 1 })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadFullProfile()
  }, [patientId])

  const loadFullProfile = async () => {
    setLoading(true)
    
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: member } = await supabase.from('clinic_members').select('role').eq('user_id', user.id).single()
      if (member) setUserRole(member.role)
    }

    const { data: pData } = await supabase.from('patients').select('*').eq('id', patientId).single()
    setPatient(pData)

    const { data: mhData } = await supabase.from('medical_histories').select('*').eq('patient_id', patientId).maybeSingle()
    if (mhData) {
      setMedHistory(mhData)
      setHistoryForm({
        allergies: mhData.allergies || '',
        medical_conditions: mhData.medical_conditions || '',
        current_medications: mhData.current_medications || '',
        treatment_plan: mhData.treatment_plan || ''
      })
    }

    const { data: notesData } = await supabase.from('clinical_notes').select('*').eq('patient_id', patientId).order('created_at', { ascending: false })
    if (notesData) setNotes(notesData)

    const { data: treatData } = await supabase.from('treatments').select('*').eq('patient_id', patientId).order('created_at', { ascending: false })
    if (treatData) setTreatments(treatData)

    setLoading(false)
  }

  const handleSaveHistory = async () => {
    setSaving(true)
    if (medHistory?.id) {
      await supabase.from('medical_histories').update(historyForm).eq('id', medHistory.id)
    } else {
      await supabase.from('medical_histories').insert({ clinic_id: patient.clinic_id, patient_id: patientId, ...historyForm })
    }
    setIsEditingHistory(false)
    loadFullProfile()
    setSaving(false)
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setSaving(true)
    await supabase.from('clinical_notes').insert({ clinic_id: patient.clinic_id, patient_id: patientId, note: newNote })
    setNewNote('')
    loadFullProfile()
    setSaving(false)
  }

  const handleStartTreatment = async () => {
    if (!treatmentForm.procedure_name.trim()) return
    setSaving(true)
    await supabase.from('treatments').insert({
      clinic_id: patient.clinic_id,
      patient_id: patientId,
      procedure_name: treatmentForm.procedure_name,
      total_sittings: treatmentForm.total_sittings
    })
    setShowNewTreatment(false)
    setTreatmentForm({ procedure_name: '', total_sittings: 1 })
    loadFullProfile()
    setSaving(false)
  }

  const handleLogSitting = async (treatment: any) => {
    setSaving(true)
    const newCompleted = treatment.completed_sittings + 1
    const isFinished = newCompleted >= treatment.total_sittings

    await supabase.from('treatments').update({
      completed_sittings: newCompleted,
      status: isFinished ? 'completed' : 'in_progress'
    }).eq('id', treatment.id)

    const dueDate = new Date()
    dueDate.setDate(dueDate.getDate() + (isFinished ? 3 : 1)) 

    await supabase.from('follow_ups').insert({
      clinic_id: patient.clinic_id,
      patient_id: patientId,
      reason: isFinished 
        ? `Post-procedure check-in for: ${treatment.procedure_name}` 
        : `Schedule Next Sitting (${newCompleted + 1} of ${treatment.total_sittings}) for: ${treatment.procedure_name}`,
      due_date: dueDate.toISOString()
    })

    loadFullProfile()
    setSaving(false)
  }

  // --- NEW: UNDO SITTING LOGIC ---
  const handleUndoSitting = async (treatment: any) => {
    if (treatment.completed_sittings <= 0) return
    setSaving(true)
    
    const newCompleted = treatment.completed_sittings - 1

    // 1. Revert the treatment sitting count and status
    await supabase.from('treatments').update({
      completed_sittings: newCompleted,
      status: 'in_progress'
    }).eq('id', treatment.id)

    // 2. Magic Cleanup: Delete the pending follow-up task we accidentally generated!
    // We search for a pending task for this patient that contains the procedure name.
    await supabase.from('follow_ups')
      .delete()
      .eq('patient_id', patientId)
      .eq('status', 'pending')
      .ilike('reason', `%${treatment.procedure_name}%`)

    loadFullProfile()
    setSaving(false)
  }

  if (loading) return <div className="flex justify-center p-8">Loading patient profile...</div>
  if (!patient) return <div className="flex justify-center p-8">Patient not found.</div>

  const isDentist = userRole === 'dentist' || userRole === 'platform_owner'

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center gap-4 bg-white p-4 rounded-[12px] border border-brand-border shadow-sm">
        <button onClick={onBack} className="p-2 bg-brand-offwhite rounded-[8px] border border-brand-border hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-brand-navy" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-brand-navy">{patient.name}</h2>
          <p className="text-brand-slate font-medium">{patient.phone} • {patient.gender || 'Unspecified'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT COLUMN: Medical Overview */}
        <div className="lg:col-span-1 space-y-6">
          <div className={`p-5 rounded-[12px] shadow-sm border transition-colors ${medHistory?.allergies ? 'bg-status-danger-bg border-red-200' : 'bg-white border-brand-border'}`}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-brand-navy flex items-center gap-2">
                <AlertTriangle className={`w-5 h-5 ${medHistory?.allergies ? 'text-status-danger-text' : 'text-brand-slate'}`} />
                Medical Overview
              </h3>
              {isDentist && !isEditingHistory && (
                <button onClick={() => setIsEditingHistory(true)} className="text-sm text-brand-techblue font-medium hover:underline">Edit</button>
              )}
            </div>

            {isEditingHistory && isDentist ? (
              <div className="space-y-3">
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Allergies</label><textarea value={historyForm.allergies} onChange={e => setHistoryForm({...historyForm, allergies: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" rows={2} /></div>
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Conditions</label><textarea value={historyForm.medical_conditions} onChange={e => setHistoryForm({...historyForm, medical_conditions: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" rows={2} /></div>
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Current Medications</label><textarea value={historyForm.current_medications} onChange={e => setHistoryForm({...historyForm, current_medications: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" rows={2} /></div>
                <div className="pt-2 border-t border-brand-border"><label className="block text-xs font-bold text-brand-navy mb-1">Proposed Treatment Plan</label><textarea value={historyForm.treatment_plan} onChange={e => setHistoryForm({...historyForm, treatment_plan: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none bg-brand-offwhite" rows={3} /></div>
                <div className="flex gap-2 pt-2">
                  <Button variant="primary" onClick={handleSaveHistory} disabled={saving}>Save</Button>
                  <Button variant="secondary" onClick={() => setIsEditingHistory(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-sm text-brand-slate">
                <div><strong className="block text-brand-darkslate mb-1">Allergies:</strong>{medHistory?.allergies ? <span className="text-status-danger-text font-semibold">{medHistory.allergies}</span> : 'None'}</div>
                <div><strong className="block text-brand-darkslate mb-1">Conditions:</strong>{medHistory?.medical_conditions || 'None'}</div>
                <div><strong className="block text-brand-darkslate mb-1">Medications:</strong>{medHistory?.current_medications || 'None'}</div>
                <div className="pt-3 mt-3 border-t border-brand-border">
                  <strong className="block text-brand-navy mb-1 flex items-center gap-2"><ClipboardList className="w-4 h-4" /> Treatment Plan:</strong>
                  <div className="bg-brand-offwhite p-3 rounded-[8px] text-brand-text font-medium whitespace-pre-wrap">{medHistory?.treatment_plan || 'No plan recorded.'}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Clinical Work */}
        <div className="lg:col-span-2 space-y-6">
          {isDentist ? (
            <>
              {/* ACTIVE TREATMENTS */}
              <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold text-brand-navy flex items-center gap-2">
                    <Activity className="w-5 h-5 text-brand-techblue" /> Active Treatments
                  </h3>
                  {!showNewTreatment && (
                    <Button variant="secondary" className="text-xs py-1 h-8" onClick={() => setShowNewTreatment(true)}>
                      <Plus className="w-3 h-3 mr-1" /> New
                    </Button>
                  )}
                </div>

                {showNewTreatment && (
                  <div className="mb-4 p-4 bg-brand-offwhite border border-brand-border rounded-[8px] flex flex-col sm:flex-row gap-3">
                    <input type="text" placeholder="Procedure (e.g. Root Canal)" value={treatmentForm.procedure_name} onChange={e => setTreatmentForm({...treatmentForm, procedure_name: e.target.value})} className="flex-1 p-2 text-sm rounded-[8px] border border-brand-border outline-none focus:ring-2 focus:ring-brand-techblue" />
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-brand-slate">Sittings:</span>
                      <input type="number" min="1" max="10" value={treatmentForm.total_sittings} onChange={e => setTreatmentForm({...treatmentForm, total_sittings: parseInt(e.target.value)})} className="w-16 p-2 text-sm rounded-[8px] border border-brand-border outline-none focus:ring-2 focus:ring-brand-techblue" />
                    </div>
                    <div className="flex gap-2">
                      <Button variant="primary" onClick={handleStartTreatment} disabled={saving}>Start</Button>
                      <Button variant="secondary" onClick={() => setShowNewTreatment(false)}>Cancel</Button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {treatments.length === 0 ? (
                    <p className="text-sm text-brand-slate text-center py-2">No active treatments.</p>
                  ) : (
                    treatments.map(t => (
                      <div key={t.id} className={`p-4 border rounded-[8px] flex justify-between items-center ${t.status === 'completed' ? 'bg-status-success-bg/30 border-green-200' : 'bg-white border-brand-border'}`}>
                        <div>
                          <h4 className="font-bold text-brand-navy">{t.procedure_name}</h4>
                          <p className="text-xs text-brand-slate mt-1">
                            Status: <span className="font-semibold text-brand-techblue">{t.completed_sittings} of {t.total_sittings} Sittings Completed</span>
                          </p>
                        </div>
                        
                        {/* THE NEW UNDO & LOG BUTTONS */}
                        <div className="flex items-center gap-2">
                          {t.completed_sittings > 0 && (
                            <button 
                              onClick={() => handleUndoSitting(t)} 
                              disabled={saving}
                              title="Undo last sitting"
                              className="p-2 border border-brand-border rounded-[8px] text-brand-slate hover:bg-brand-offwhite hover:text-status-danger-text transition-colors"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          
                          {t.status !== 'completed' ? (
                            <Button variant="secondary" className="text-xs" disabled={saving} onClick={() => handleLogSitting(t)}>
                              <CheckCircle2 className="w-4 h-4 mr-2 text-brand-teal" /> Log Sitting
                            </Button>
                          ) : (
                            <span className="text-xs font-bold text-status-success-text flex items-center bg-status-success-bg px-3 py-1 rounded-full border border-green-200">
                              <CheckCircle2 className="w-4 h-4 mr-1" /> Finished
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* CLINICAL NOTES */}
              <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
                <h3 className="text-xl font-bold text-brand-navy mb-4">Clinical Notes</h3>
                <div className="mb-6 bg-brand-offwhite p-4 rounded-[8px] border border-brand-border">
                  <textarea placeholder="Record examination findings, chief complaint, or visit notes..." value={newNote} onChange={e => setNewNote(e.target.value)} className="w-full p-3 bg-white border border-brand-border rounded-[8px] outline-none focus:border-brand-techblue focus:ring-2 focus:ring-brand-techblue/20 resize-none mb-3" rows={3} />
                  <div className="flex justify-end">
                    <Button variant="primary" onClick={handleAddNote} disabled={saving || !newNote.trim()}>Add Note</Button>
                  </div>
                </div>
                <div className="space-y-4">
                  {notes.length === 0 ? (
                    <p className="text-center text-brand-slate py-8 bg-brand-offwhite rounded-[8px] border border-brand-border border-dashed">No clinical history recorded yet.</p>
                  ) : (
                    notes.map(note => (
                      <div key={note.id} className="p-4 border-l-4 border-brand-techblue bg-brand-offwhite rounded-r-[8px]">
                        <div className="text-xs text-brand-slate mb-2 font-medium">{new Date(note.created_at).toLocaleString()}</div>
                        <p className="text-brand-text whitespace-pre-wrap">{note.note}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border flex items-center justify-center h-full min-h-[300px]">
              <div className="text-center max-w-sm">
                <strong className="block text-brand-navy text-xl mb-2">Clinical Area Restricted</strong>
                <p className="text-brand-slate text-sm">Only the clinical team has access to treatment records and notes.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}