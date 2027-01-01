import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { ArrowLeft, AlertTriangle, ClipboardList, Activity, Plus, CheckCircle2, RotateCcw, FileText, Upload, FileImage, Download, MessageCircle, Copy, Check } from 'lucide-react'

export const PatientProfile = ({ patientId, onBack }: { patientId: string, onBack: () => void }) => {
  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState('')
  const [clinicName, setClinicName] = useState('')
  
  const [patient, setPatient] = useState<any>(null)
  const [medHistory, setMedHistory] = useState<any>(null)
  const [notes, setNotes] = useState<any[]>([])
  const [treatments, setTreatments] = useState<any[]>([])
  const [documents, setDocuments] = useState<any[]>([]) 

  const [isEditingHistory, setIsEditingHistory] = useState(false)
  const [historyForm, setHistoryForm] = useState({ allergies: '', medical_conditions: '', current_medications: '', treatment_plan: '' })
  const [newNote, setNewNote] = useState('')
  
  const [showNewTreatment, setShowNewTreatment] = useState(false)
  const [treatmentForm, setTreatmentForm] = useState({ procedure_name: '', total_sittings: 1 })
  const [saving, setSaving] = useState(false)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  // Sub-tabs for the Dentist's view
  const [activeTab, setActiveTab] = useState<'clinical' | 'comms'>('clinical')

  useEffect(() => {
    loadFullProfile()
  }, [patientId])

  const loadFullProfile = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: member } = await supabase.from('clinic_members').select('clinic_id, role').eq('user_id', user.id).single()
      if (member) {
        setUserRole(member.role)
        const { data: clinic } = await supabase.from('clinics').select('name').eq('id', member.clinic_id).single()
        if (clinic) setClinicName(clinic.name)
      }
    }

    const { data: pData } = await supabase.from('patients').select('*').eq('id', patientId).single()
    setPatient(pData)

    const { data: mhData } = await supabase.from('medical_histories').select('*').eq('patient_id', patientId).maybeSingle()
    if (mhData) {
      setMedHistory(mhData)
      setHistoryForm({ allergies: mhData.allergies || '', medical_conditions: mhData.medical_conditions || '', current_medications: mhData.current_medications || '', treatment_plan: mhData.treatment_plan || '' })
    }

    const { data: notesData } = await supabase.from('clinical_notes').select('*').eq('patient_id', patientId).order('created_at', { ascending: false })
    if (notesData) setNotes(notesData)

    const { data: treatData } = await supabase.from('treatments').select('*').eq('patient_id', patientId).order('created_at', { ascending: false })
    if (treatData) setTreatments(treatData)

    const { data: docsData } = await supabase.from('patient_documents').select('*').eq('patient_id', patientId).order('created_at', { ascending: false })
    if (docsData) setDocuments(docsData)

    setLoading(false)
  }

  // --- ACTIONS ---
  const handleSaveHistory = async () => {
    setSaving(true)
    if (medHistory?.id) await supabase.from('medical_histories').update(historyForm).eq('id', medHistory.id)
    else await supabase.from('medical_histories').insert({ clinic_id: patient.clinic_id, patient_id: patientId, ...historyForm })
    setIsEditingHistory(false); loadFullProfile(); setSaving(false)
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setSaving(true)
    await supabase.from('clinical_notes').insert({ clinic_id: patient.clinic_id, patient_id: patientId, note: newNote })
    setNewNote(''); loadFullProfile(); setSaving(false)
  }

  const handleStartTreatment = async () => {
    if (!treatmentForm.procedure_name.trim()) return
    setSaving(true)
    await supabase.from('treatments').insert({ clinic_id: patient.clinic_id, patient_id: patientId, procedure_name: treatmentForm.procedure_name, total_sittings: treatmentForm.total_sittings })
    setShowNewTreatment(false); setTreatmentForm({ procedure_name: '', total_sittings: 1 })
    loadFullProfile(); setSaving(false)
  }

  const handleLogSitting = async (treatment: any) => {
    setSaving(true)
    const newCompleted = treatment.completed_sittings + 1
    const isFinished = newCompleted >= treatment.total_sittings
    await supabase.from('treatments').update({ completed_sittings: newCompleted, status: isFinished ? 'completed' : 'in_progress' }).eq('id', treatment.id)
    const dueDate = new Date(); dueDate.setDate(dueDate.getDate() + (isFinished ? 3 : 1)) 
    await supabase.from('follow_ups').insert({
      clinic_id: patient.clinic_id, patient_id: patientId, due_date: dueDate.toISOString(),
      reason: isFinished ? `Post-procedure check-in for: ${treatment.procedure_name}` : `Schedule Next Sitting (${newCompleted + 1} of ${treatment.total_sittings}) for: ${treatment.procedure_name}`
    })
    loadFullProfile(); setSaving(false)
  }

  const handleUndoSitting = async (treatment: any) => {
    if (treatment.completed_sittings <= 0) return
    setSaving(true)
    await supabase.from('treatments').update({ completed_sittings: treatment.completed_sittings - 1, status: 'in_progress' }).eq('id', treatment.id)
    await supabase.from('follow_ups').delete().eq('patient_id', patientId).eq('status', 'pending').ilike('reason', `%${treatment.procedure_name}%`)
    loadFullProfile(); setSaving(false)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return alert("File must be smaller than 5MB")
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) return alert("Only JPG, PNG, and PDF allowed.")
    setUploadingDoc(true)
    try {
      const safeFileName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
      const filePath = `${patient.clinic_id}/${patientId}/${Date.now()}_${safeFileName}`
      const { error: uploadError } = await supabase.storage.from('clinic-documents').upload(filePath, file)
      if (uploadError) throw uploadError
      const { error: dbError } = await supabase.from('patient_documents').insert({ clinic_id: patient.clinic_id, patient_id: patientId, file_name: file.name, file_path: filePath, file_type: file.type })
      if (dbError) throw dbError
      loadFullProfile()
    } catch (err: any) { alert("Error: " + err.message) } finally { setUploadingDoc(false) }
  }

  const toggleShareable = async (docId: string, currentStatus: boolean) => {
    await supabase.from('patient_documents').update({ is_shareable: !currentStatus }).eq('id', docId)
    loadFullProfile()
  }

  const viewDocument = async (filePath: string) => {
    const { data, error } = await supabase.storage.from('clinic-documents').createSignedUrl(filePath, 60)
    if (error) alert("Error viewing document: " + error.message)
    if (data) window.open(data.signedUrl, '_blank')
  }

  if (loading) return <div className="flex justify-center p-8">Loading patient profile...</div>
  if (!patient) return <div className="flex justify-center p-8">Patient not found.</div>

  const isDentist = userRole === 'dentist' || userRole === 'platform_owner'

  // --- WHATSAPP TEMPLATES BUILDER ---
  const waTemplates = [
    { label: "Booking Confirmed", text: `Hello ${patient.name}, your appointment at ${clinicName} is confirmed. Please arrive 5 minutes early. For directions, reply to this message.` },
    { label: "Appointment Reminder", text: `Hello ${patient.name}, this is a gentle reminder from ${clinicName} for your upcoming appointment. Let us know if you need to reschedule.` },
    { label: "Post-Treatment Check", text: `Hello ${patient.name}, checking in from ${clinicName} after your recent procedure. How are you feeling today? Let us know if you have any pain or concerns.` },
    { label: "6-Month Recall", text: `Hello ${patient.name}, it's been 6 months since your last visit to ${clinicName}! It's time for your routine checkup to keep that smile healthy. Shall we schedule a slot?` }
  ]

  const CommunicationsPanel = () => {
    const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
    
    const copyText = (text: string, index: number) => {
      navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }

    const openWhatsApp = (text: string) => {
      const formattedPhone = patient.phone.replace('+', '')
      window.open(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`, '_blank')
    }

    return (
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
          <h3 className="text-xl font-bold text-brand-navy mb-4 flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-brand-teal" /> Ready-to-Send Messages
          </h3>
          <p className="text-sm text-brand-slate mb-6">Click to open WhatsApp Web with the pre-filled message, or copy to send manually.</p>
          
          <div className="space-y-3">
            {waTemplates.map((msg, i) => (
              <div key={i} className="p-4 bg-brand-offwhite border border-brand-border rounded-[8px]">
                <h4 className="font-bold text-brand-navy text-sm mb-1">{msg.label}</h4>
                <p className="text-sm text-brand-slate mb-3 whitespace-pre-wrap">"{msg.text}"</p>
                <div className="flex gap-2">
                  <Button variant="primary" className="text-xs py-1 h-8 bg-[#25D366] hover:bg-[#1fb355] border-none text-white" onClick={() => openWhatsApp(msg.text)}>
                    <MessageCircle className="w-3 h-3 mr-1" /> Open WhatsApp
                  </Button>
                  <Button variant="secondary" className="text-xs py-1 h-8" onClick={() => copyText(msg.text, i)}>
                    {copiedIndex === i ? <Check className="w-3 h-3 mr-1 text-status-success-text" /> : <Copy className="w-3 h-3 mr-1" />} 
                    {copiedIndex === i ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
          <h3 className="text-xl font-bold text-brand-navy mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-techblue" /> Documents to Share
          </h3>
          <p className="text-sm text-brand-slate mb-4">Files approved by the clinical team for patient sharing. <strong className="text-status-danger-text">Please delete files from your downloads folder after sending on WhatsApp.</strong></p>
          
          <div className="space-y-3">
            {documents.filter(d => isDentist ? true : d.is_shareable).length === 0 ? (
              <p className="text-center text-brand-slate py-6 bg-brand-offwhite rounded-[8px] border border-brand-border border-dashed text-sm">No shareable documents available.</p>
            ) : (
              documents.filter(d => isDentist ? true : d.is_shareable).map(doc => (
                <div key={doc.id} className="p-3 border border-brand-border rounded-[8px] flex justify-between items-center bg-white">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-navy/5 rounded-[8px]">
                      {doc.file_type.includes('image') ? <FileImage className="w-5 h-5 text-brand-techblue" /> : <FileText className="w-5 h-5 text-brand-techblue" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-brand-navy text-sm">{doc.file_name}</h4>
                      {isDentist && !doc.is_shareable && <span className="text-[10px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Not Shareable</span>}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    {isDentist && (
                      <label className="flex items-center gap-1 cursor-pointer text-xs font-medium text-brand-slate border-r border-brand-border pr-3">
                        <input type="checkbox" checked={doc.is_shareable} onChange={() => toggleShareable(doc.id, doc.is_shareable)} className="w-3 h-3 text-brand-techblue" /> Shareable
                      </label>
                    )}
                    <Button variant="secondary" className="px-3 py-1 text-xs" onClick={() => viewDocument(doc.file_path)}>
                      <Download className="w-4 h-4 mr-1" /> Download
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center gap-4 bg-white p-4 rounded-[12px] border border-brand-border shadow-sm">
        <button onClick={onBack} className="p-2 bg-brand-offwhite rounded-[8px] border border-brand-border hover:bg-gray-100"><ArrowLeft className="w-5 h-5 text-brand-navy" /></button>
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
              <h3 className="font-bold text-brand-navy flex items-center gap-2"><AlertTriangle className={`w-5 h-5 ${medHistory?.allergies ? 'text-status-danger-text' : 'text-brand-slate'}`} />Medical Overview</h3>
              {isDentist && !isEditingHistory && <button onClick={() => setIsEditingHistory(true)} className="text-sm text-brand-techblue font-medium hover:underline">Edit</button>}
            </div>

            {isEditingHistory && isDentist ? (
              <div className="space-y-3">
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Allergies</label><textarea value={historyForm.allergies} onChange={e => setHistoryForm({...historyForm, allergies: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px]" rows={2} /></div>
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Conditions</label><textarea value={historyForm.medical_conditions} onChange={e => setHistoryForm({...historyForm, medical_conditions: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px]" rows={2} /></div>
                <div><label className="block text-xs font-medium text-brand-darkslate mb-1">Current Medications</label><textarea value={historyForm.current_medications} onChange={e => setHistoryForm({...historyForm, current_medications: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px]" rows={2} /></div>
                <div className="pt-2 border-t border-brand-border"><label className="block text-xs font-bold text-brand-navy mb-1">Proposed Treatment Plan</label><textarea value={historyForm.treatment_plan} onChange={e => setHistoryForm({...historyForm, treatment_plan: e.target.value})} className="w-full text-sm p-2 border border-brand-border rounded-[8px] bg-brand-offwhite" rows={3} /></div>
                <div className="flex gap-2 pt-2"><Button variant="primary" onClick={handleSaveHistory} disabled={saving}>Save</Button><Button variant="secondary" onClick={() => setIsEditingHistory(false)}>Cancel</Button></div>
              </div>
            ) : (
              <div className="space-y-4 text-sm text-brand-slate">
                <div><strong className="block text-brand-darkslate mb-1">Allergies:</strong>{medHistory?.allergies ? <span className="text-status-danger-text font-semibold">{medHistory.allergies}</span> : 'None'}</div>
                <div><strong className="block text-brand-darkslate mb-1">Conditions:</strong>{medHistory?.medical_conditions || 'None'}</div>
                <div><strong className="block text-brand-darkslate mb-1">Medications:</strong>{medHistory?.current_medications || 'None'}</div>
                <div className="pt-3 mt-3 border-t border-brand-border"><strong className="block text-brand-navy mb-1 flex items-center gap-2"><ClipboardList className="w-4 h-4" /> Treatment Plan:</strong><div className="bg-brand-offwhite p-3 rounded-[8px] text-brand-text font-medium whitespace-pre-wrap">{medHistory?.treatment_plan || 'No plan recorded.'}</div></div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-2">
          
          {isDentist ? (
            <div>
              {/* DENTIST TAB CONTROLS */}
              <div className="flex gap-4 mb-4 border-b border-brand-border">
                <button onClick={() => setActiveTab('clinical')} className={`pb-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'clinical' ? 'border-brand-techblue text-brand-techblue' : 'border-transparent text-brand-slate hover:text-brand-navy'}`}>
                  Clinical Work & Notes
                </button>
                <button onClick={() => setActiveTab('comms')} className={`pb-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'comms' ? 'border-brand-techblue text-brand-techblue' : 'border-transparent text-brand-slate hover:text-brand-navy'}`}>
                  Communications Panel
                </button>
              </div>

              {activeTab === 'clinical' ? (
                <div className="space-y-6">
                  {/* ACTIVE TREATMENTS */}
                  <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
                    <div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-brand-navy flex items-center gap-2"><Activity className="w-5 h-5 text-brand-techblue" /> Active Treatments</h3>{!showNewTreatment && <Button variant="secondary" className="text-xs py-1 h-8" onClick={() => setShowNewTreatment(true)}><Plus className="w-3 h-3 mr-1" /> New</Button>}</div>
                    {showNewTreatment && (
                      <div className="mb-4 p-4 bg-brand-offwhite border border-brand-border rounded-[8px] flex gap-3">
                        <input type="text" placeholder="Procedure..." value={treatmentForm.procedure_name} onChange={e => setTreatmentForm({...treatmentForm, procedure_name: e.target.value})} className="flex-1 p-2 text-sm rounded-[8px] border outline-none" />
                        <input type="number" min="1" max="10" value={treatmentForm.total_sittings} onChange={e => setTreatmentForm({...treatmentForm, total_sittings: parseInt(e.target.value)})} className="w-16 p-2 text-sm rounded-[8px] border outline-none" />
                        <Button variant="primary" onClick={handleStartTreatment} disabled={saving}>Start</Button>
                        <Button variant="secondary" onClick={() => setShowNewTreatment(false)}>Cancel</Button>
                      </div>
                    )}
                    <div className="space-y-3">
                      {treatments.length === 0 ? <p className="text-sm text-brand-slate text-center py-2">No active treatments.</p> : treatments.map(t => (
                        <div key={t.id} className={`p-4 border rounded-[8px] flex justify-between items-center ${t.status === 'completed' ? 'bg-status-success-bg/30 border-green-200' : 'bg-white border-brand-border'}`}>
                          <div><h4 className="font-bold text-brand-navy">{t.procedure_name}</h4><p className="text-xs text-brand-slate mt-1"><span className="font-semibold text-brand-techblue">{t.completed_sittings} of {t.total_sittings} Sittings Completed</span></p></div>
                          <div className="flex items-center gap-2">
                            {t.completed_sittings > 0 && <button onClick={() => handleUndoSitting(t)} disabled={saving} className="p-2 border rounded-[8px] hover:bg-brand-offwhite hover:text-status-danger-text"><RotateCcw className="w-4 h-4" /></button>}
                            {t.status !== 'completed' ? <Button variant="secondary" className="text-xs" disabled={saving} onClick={() => handleLogSitting(t)}>Log Sitting</Button> : <span className="text-xs font-bold text-status-success-text flex items-center bg-status-success-bg px-3 py-1 rounded-full border border-green-200">Finished</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* CLINICAL NOTES */}
                  <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
                    <h3 className="text-xl font-bold text-brand-navy mb-4">Clinical Notes</h3>
                    <div className="mb-6 bg-brand-offwhite p-4 rounded-[8px] border border-brand-border">
                      <textarea placeholder="Record examination findings..." value={newNote} onChange={e => setNewNote(e.target.value)} className="w-full p-3 bg-white border rounded-[8px] outline-none resize-none mb-3" rows={3} />
                      <div className="flex justify-end"><Button variant="primary" onClick={handleAddNote} disabled={saving || !newNote.trim()}>Add Note</Button></div>
                    </div>
                    <div className="space-y-4">
                      {notes.map(note => (
                        <div key={note.id} className="p-4 border-l-4 border-brand-techblue bg-brand-offwhite rounded-r-[8px]">
                          <div className="text-xs text-brand-slate mb-2 font-medium">{new Date(note.created_at).toLocaleString()}</div>
                          <p className="text-brand-text whitespace-pre-wrap">{note.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* DOCUMENTS UPLOAD (Dentist Only) */}
                  <div className="bg-white p-6 rounded-[12px] shadow-card border border-brand-border">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-xl font-bold text-brand-navy flex items-center gap-2"><Upload className="w-5 h-5 text-brand-techblue" /> Upload Document</h3>
                      <div>
                        <input type="file" id="file-upload" className="hidden" accept=".jpg,.jpeg,.png,.pdf" onChange={handleFileUpload} disabled={uploadingDoc} />
                        <label htmlFor="file-upload" className="cursor-pointer inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-[8px] bg-brand-navy text-white hover:bg-[#0c2049] transition-colors"><Upload className="w-4 h-4 mr-2" /> {uploadingDoc ? 'Uploading...' : 'Upload File'}</label>
                      </div>
                    </div>
                    <p className="text-sm text-brand-slate">Upload X-rays or prescriptions. They will appear in the Communications Panel for the receptionist to share if marked shareable.</p>
                  </div>
                </div>
              ) : (
                <CommunicationsPanel />
              )}
            </div>
          ) : (
            // RECEPTIONIST VIEW
            <CommunicationsPanel />
          )}
        </div>
      </div>
    </div>
  )
}