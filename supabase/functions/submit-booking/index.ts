import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { 
      clinicId, name, phone, email, preferredDate, preferredTime, 
      consentAccepted, consentVersion, turnstileToken 
    } = await req.json()

    if (!turnstileToken) throw new Error("Bot verification missing.")
    
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
    if (!turnstileSecret) throw new Error("Server configuration error: No Secret Key found.")

    // BULLETPROOF FORMAT: URLSearchParams is the safest way to talk to Cloudflare
    const formData = new URLSearchParams()
    formData.append('secret', turnstileSecret)
    formData.append('response', turnstileToken)

    const cfResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    })
    
    const cfData = await cfResponse.json()
    
    if (!cfData.success) {
      const errorCodes = cfData['error-codes']?.join(', ') || 'Unknown'
      throw new Error(`Cloudflare blocked this. Reason: ${errorCodes}`)
    }

    // --- USER IS HUMAN ---
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { error } = await supabaseAdmin
      .from('booking_requests')
      .insert({
        clinic_id: clinicId,
        name: name,
        phone: phone,
        email: email,
        preferred_date: preferredDate,
        preferred_time: preferredTime,
        consent_accepted: consentAccepted,
        consent_version: consentVersion,
        status: 'pending'
      })

    if (error) throw new Error(`Database Error: ${error.message}`)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200, 
    })
  }
})