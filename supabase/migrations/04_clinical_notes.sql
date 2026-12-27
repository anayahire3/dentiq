CREATE TABLE clinical_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE clinical_notes ENABLE ROW LEVEL SECURITY;

-- Security Policy: ONLY Dentists can see notes for their clinic.
-- We intentionally DO NOT write a policy for Receptionists. 
-- By default, this means the database will return 0 rows to them, even if they hack the API.
CREATE POLICY "Dentists can manage clinical notes"
ON clinical_notes FOR ALL
USING (
  clinic_id IN (
    SELECT clinic_id FROM clinic_members 
    WHERE user_id = auth.uid() AND role = 'dentist'
  )
);