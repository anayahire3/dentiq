import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// This allows our React app to talk to the Edge Function without browser errors
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS (Browser security check)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Get the Auth token from the person making the request
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Missing Authorization header')

    // 2. Connect to Supabase as the user making the request
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )

    // 3. Verify who the user is
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    // 4. SECURITY CHECK: Are they a Platform Admin?
    const { data: adminData, error: adminError } = await supabaseClient
      .from('platform_admins')
      .select('*')
      .eq('id', user.id)
      .single()

    if (adminError || !adminData) {
      throw new Error('Forbidden: Only Platform Owners can invite clinics.')
    }

    // --- IF WE REACH HERE, THE USER IS VERIFIED AS YOU (THE OWNER) ---

    // 5. Read the data sent from the React app
    const { clinicName, dentistEmail } = await req.json()

    // 6. Connect to Supabase using the secret God-level Service Role Key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // A. Create the Clinic
    const { data: clinic, error: clinicError } = await supabaseAdmin
      .from('clinics')
      .insert({ name: clinicName })
      .select()
      .single()
    if (clinicError) throw new Error(`Failed to create clinic: ${clinicError.message}`)

    // B. Create the Dentist User (This automatically emails them a secure invite link!)
    const { data: dentistAuth, error: dentistError } = await supabaseAdmin.auth.admin.inviteUserByEmail(dentistEmail)
    if (dentistError) throw new Error(`Failed to invite dentist: ${dentistError.message}`)

    // C. Link the Dentist to their new Clinic with the 'dentist' role
    const { error: memberError } = await supabaseAdmin
      .from('clinic_members')
      .insert({
        clinic_id: clinic.id,
        user_id: dentistAuth.user.id,
        role: 'dentist'
      })
    if (memberError) throw new Error(`Failed to assign role: ${memberError.message}`)

    // Success! Return the new clinic info.
    return new Response(JSON.stringify({ success: true, clinic }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    // If anything fails, return a safe error message
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})