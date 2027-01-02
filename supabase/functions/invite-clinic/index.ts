import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// FIX: Added ": Request" here so TypeScript knows what this is!
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Missing Authorization header')

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    const { data: adminData, error: adminError } = await supabaseClient
      .from('platform_admins')
      .select('*')
      .eq('id', user.id)
      .single()

    if (adminError || !adminData) {
      throw new Error('Forbidden: Only Platform Owners can invite clinics.')
    }

    const { clinicName, dentistEmail } = await req.json()

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // We save the contact_email into the database!
    const { data: clinic, error: clinicError } = await supabaseAdmin
      .from('clinics')
      .insert({ name: clinicName, contact_email: dentistEmail })
      .select()
      .single()
    if (clinicError) throw new Error(`Failed to create clinic: ${clinicError.message}`)

    const { data: dentistAuth, error: dentistError } = await supabaseAdmin.auth.admin.inviteUserByEmail(dentistEmail)
    if (dentistError) throw new Error(`Failed to invite dentist: ${dentistError.message}`)

    const { error: memberError } = await supabaseAdmin
      .from('clinic_members')
      .insert({ clinic_id: clinic.id, user_id: dentistAuth.user.id, role: 'dentist' })
    if (memberError) throw new Error(`Failed to assign role: ${memberError.message}`)

    return new Response(JSON.stringify({ success: true, clinic }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 })
    
  // FIX: Added ": any" here to satisfy the linter
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
  }
})