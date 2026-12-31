import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Turnstile } from '@marsidev/react-turnstile'
import { Button } from '../components/ui/Button'
import { Calendar, Clock, User, Phone, Mail, CheckCircle2 } from 'lucide-react'

// We need the Turnstile site key from our .env file!
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY
const CONSENT_VERSION = "v1.0-2026"

export const PublicBooking = ({ clinicId }: { clinicId: string }) => {
  const [clinicName, setClinicName] = useState('Loading clinic...')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  
  // Form State
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    phone: '+91',
    email: '',
    date: '',
    time: '10:00'
  })
  
  // Consent State
  const [consentData, setConsentData] = useState(false)
  const [consentComms, setConsentComms] = useState(false)

  // 1. When the page loads, fetch the clinic's public name
  useEffect(() => {
    const fetchClinic = async () => {
      const { data } = await supabase.from('clinics').select('name').eq('id', clinicId).single()
      if (data) setClinicName(data.name)
      else setClinicName("Clinic Not Found")
      setLoading(false)
    }
    fetchClinic()
  }, [clinicId])

  // 2. Submit the form to our Edge Function
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    // Validations
    if (!turnstileToken) return setError("Please complete the security check.")
    if (!consentData || !consentComms) return setError("You must accept both consent boxes to proceed.")
    if (!/^\+91\d{10}$/.test(form.phone)) return setError("Phone number must be exactly 10 digits after +91.")
    
    // Check if date is in the past
    if (new Date(form.date) < new Date(new Date().setHours(0,0,0,0))) {
      return setError("Please select a future date.")
    }

    setSubmitting(true)

    try {
      const { data, error: functionError } = await supabase.functions.invoke('submit-booking', {
        body: {
          clinicId,
          name: form.name,
          phone: form.phone,
          email: form.email,
          preferredDate: form.date,
          preferredTime: form.time,
          consentAccepted: true,
          consentVersion: CONSENT_VERSION,
          turnstileToken
        }
      })

      if (functionError) throw functionError
      if (data.error) throw new Error(data.error)

      setSuccess(true)
    } catch (err: any) {
      setError(err.message)
      // Reset Turnstile so they can try again
      setTurnstileToken(null) 
    } finally {
      setSubmitting(false)
    }
  }

  // --- SUCCESS SCREEN ---
  if (success) {
    return (
      <div className="min-h-screen bg-brand-offwhite flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-[16px] shadow-card border border-brand-border p-8 text-center animate-in zoom-in-95 duration-500">
          <CheckCircle2 className="w-16 h-16 text-status-success-text mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-brand-navy mb-2">Request Received!</h2>
          <p className="text-brand-slate mb-6">
            Thank you. <strong>{clinicName}</strong> has received your appointment request. 
            The clinic staff will review the schedule and confirm your appointment by phone or WhatsApp shortly.
          </p>
          <p className="text-xs text-brand-slate italic border-t border-brand-border pt-4">
            Powered securely by Dentiq.
          </p>
        </div>
      </div>
    )
  }

  // --- LOADING SCREEN ---
  if (loading) {
    return <div className="min-h-screen bg-brand-offwhite flex items-center justify-center">Loading...</div>
  }

  // --- BOOKING FORM SCREEN ---
  return (
    <div className="min-h-screen bg-brand-offwhite py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        
        {/* Branding Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-brand-navy mb-2">{clinicName}</h1>
          <p className="text-brand-slate">Request an Appointment</p>
        </div>

        <div className="bg-white shadow-card rounded-[16px] border border-brand-border overflow-hidden">
          {/* Emergency Warning */}
          <div className="bg-status-warning-bg border-b border-status-warning-text/20 p-4 text-center">
            <p className="text-status-warning-text font-bold text-sm">
              For dental emergencies, please call the clinic directly. Do not use this form.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            {error && (
              <div className="p-4 bg-status-danger-bg text-status-danger-text text-sm rounded-[8px] font-medium text-center">
                {error}
              </div>
            )}

            {/* Patient Details */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-brand-navy border-b border-brand-border pb-2">Your Details</h3>
              
              <div>
                <label className="block text-sm font-medium text-brand-darkslate mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
                  <input required type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Mobile Number</label>
                  <div className="relative">
                    <Phone className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
                    <input required type="tel" maxLength={13} value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
                    <input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* Date & Time Preferences */}
            <div className="space-y-4 pt-4">
              <h3 className="text-lg font-bold text-brand-navy border-b border-brand-border pb-2">Preferred Time</h3>
              <p className="text-sm text-brand-slate mb-4">Select when you would like to visit. The clinic will call you to confirm the exact availability.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Date</label>
                  <div className="relative">
                    <Calendar className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
                    <input required type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-darkslate mb-1">Approximate Time</label>
                  <div className="relative">
                    <Clock className="w-5 h-5 absolute left-3 top-3 text-brand-slate" />
                    <input required type="time" value={form.time} onChange={e => setForm({...form, time: e.target.value})} className="w-full pl-10 pr-4 py-2 border border-brand-border rounded-[8px] focus:ring-2 focus:ring-brand-techblue outline-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* Legal Consent (DPDP Act Compliance) */}
            <div className="pt-6 border-t border-brand-border">
              <h3 className="text-sm font-bold text-brand-navy mb-3">Privacy & Consent</h3>
              <div className="bg-brand-offwhite p-4 rounded-[8px] text-xs text-brand-slate mb-4 border border-brand-border h-32 overflow-y-auto">
                <strong>Privacy Notice (DRAFT TEMPLATE)</strong><br />
                As per the Digital Personal Data Protection Act (DPDP) 2023, by submitting this form, you consent to {clinicName} collecting your name, phone number, and email address for the sole purpose of scheduling your appointment, sending reminders, and maintaining your treatment records. Your data is accessible only by authorized clinic staff and is stored securely by our service provider (Dentiq) without third-party sharing. You may request to view, correct, or erase your data, or withdraw this consent at any time by contacting the clinic directly. This form is a request and does not guarantee an appointment until confirmed.
              </div>
              
              <div className="space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" required checked={consentData} onChange={e => setConsentData(e.target.checked)} className="mt-1 w-4 h-4 text-brand-techblue rounded border-brand-border focus:ring-brand-techblue" />
                  <span className="text-sm text-brand-darkslate">I have read the Privacy Notice and consent to the clinic storing my details for appointments and treatment records.</span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" required checked={consentComms} onChange={e => setConsentComms(e.target.checked)} className="mt-1 w-4 h-4 text-brand-techblue rounded border-brand-border focus:ring-brand-techblue" />
                  <span className="text-sm text-brand-darkslate">I consent to receive appointment reminders by email, and to be contacted by phone or WhatsApp to confirm my booking.</span>
                </label>
              </div>
            </div>

            {/* Cloudflare Turnstile */}
            <div className="flex justify-center pt-4">
              {TURNSTILE_SITE_KEY ? (
                <Turnstile siteKey={TURNSTILE_SITE_KEY} onSuccess={(token) => setTurnstileToken(token)} />
              ) : (
                <div className="text-red-500 text-sm">Security configuration missing. Please contact support.</div>
              )}
            </div>

            <Button type="submit" variant="primary" className="w-full py-3 text-lg mt-4" disabled={submitting || !turnstileToken || !consentData || !consentComms}>
              {submitting ? 'Submitting Request...' : 'Request Appointment'}
            </Button>

          </form>
        </div>
      </div>
    </div>
  )
}