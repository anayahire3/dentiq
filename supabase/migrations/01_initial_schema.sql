-- 1. CLINICS TABLE
-- This stores the basic info for each dental practice.
CREATE TABLE clinics (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. CLINIC MEMBERS TABLE
-- This links a logged-in user to a specific clinic and gives them a role (dentist, receptionist, owner).
-- Security Note: We store roles here, NOT in the user's browser, so they cannot be faked.
CREATE TABLE clinic_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- Links to Supabase's secure login system
  role TEXT NOT NULL CHECK (role IN ('platform_owner', 'dentist', 'receptionist')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(clinic_id, user_id) -- A user can only have one role per clinic
);

-- 3. PATIENTS TABLE
-- This stores the basic patient profile.
CREATE TABLE patients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. PERFORMANCE INDEXES
-- These make searching by clinic_id lightning fast.
CREATE INDEX idx_clinic_members_clinic_id ON clinic_members(clinic_id);
CREATE INDEX idx_patients_clinic_id ON patients(clinic_id);
CREATE INDEX idx_patients_phone ON patients(phone);

-- ==========================================
-- ROW LEVEL SECURITY (THE IRON WALL)
-- ==========================================
-- Turn on the security system for all three tables. By default, this blocks ALL access.
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

-- Policy 1: A user can see their own membership profile.
CREATE POLICY "Users can see their own membership" 
ON clinic_members FOR SELECT 
USING (user_id = auth.uid());

-- Policy 2: A user can only see the Clinic they belong to.
CREATE POLICY "Users can see their own clinic" 
ON clinics FOR SELECT 
USING (
  id IN (
    SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid()
  )
);

-- Policy 3: A user can only see, add, edit, or delete Patients that belong to THEIR clinic.
-- If Clinic B tries to query patients, this rule silently hides Clinic A's patients.
CREATE POLICY "Users can access patients in their clinic" 
ON patients FOR ALL 
USING (
  clinic_id IN (
    SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid()
  )
);