import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

Deno.serve(async (req: Request) => {
  // We check a custom secret header so hackers can't trigger this function manually
  const authHeader = req.headers.get('Authorization')
  if (authHeader !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Find appointments exactly 6 hours from now (with a 15-minute buffer)
    const now = new Date()
    const targetStart = new Date(now.getTime() + (6 * 60 * 60 * 1000)) // 6 hours from now
    const targetEnd = new Date(targetStart.getTime() + (15 * 60 * 1000)) // + 15 mins

    const { data: appointments, error } = await supabaseAdmin
      .from('appointments')
      .select(`
        id, start_time, contact_email,
        patients (name),
        clinics (name, phone, address)
      `)
      .eq('status', 'Scheduled')
      .not('contact_email', 'is', null)
      .gte('start_time', targetStart.toISOString())
      .lt('start_time', targetEnd.toISOString())

    if (error) throw error
    if (!appointments || appointments.length === 0) {
      return new Response(JSON.stringify({ message: "No reminders to send." }), { status: 200 })
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    let sentCount = 0

    // 2. Loop through and send the emails!
    for (const apt of appointments) {
      const aptTime = new Date(apt.start_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      const aptDate = new Date(apt.start_time).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })
      
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; color: #172B4D; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #E9F0F7; border-radius: 10px;">
          <h2 style="color: #102B60;">Appointment Reminder</h2>
          <p>Hello ${apt.patients.name},</p>
          <p>This is a gentle reminder for your upcoming appointment at <strong>${apt.clinics.name}</strong>.</p>
          <div style="background-color: #F4F8FC; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0 0 10px 0;"><strong>Date:</strong> ${aptDate}</p>
            <p style="margin: 0 0 10px 0;"><strong>Time:</strong> ${aptTime}</p>
            <p style="margin: 0;"><strong>Location:</strong> ${apt.clinics.address || 'Please contact clinic for directions.'}</p>
          </div>
          <p style="font-size: 14px; color: #718096;">To reschedule or cancel, please call the clinic directly at ${apt.clinics.phone}.</p>
        </div>
      `

      // Send via Resend API
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${resendApiKey}`
        },
        body: JSON.stringify({
          from: 'Dentiq Notifications <onboarding@resend.dev>', // Resend's testing email address
          to: apt.contact_email,
          subject: `Reminder: Appointment at ${apt.clinics.name}`,
          html: emailHtml
        })
      })

      if (res.ok) sentCount++
    }

    return new Response(JSON.stringify({ success: true, sent: sentCount }), { status: 200 })

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400 })
  }
})