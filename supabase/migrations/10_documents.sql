-- 1. THE DOCUMENTS METADATA TABLE
CREATE TABLE patient_documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  is_shareable BOOLEAN DEFAULT false, -- If true, the receptionist can email it to the patient!
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. SECURE THE TABLE
ALTER TABLE patient_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manage documents" ON patient_documents FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid())
);

CREATE TRIGGER docs_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON patient_documents FOR EACH ROW EXECUTE FUNCTION process_audit_log();

-- 3. SECURE THE ACTUAL FILES IN THE BUCKET
-- This policy physically prevents Clinic B from downloading Clinic A's files.
-- It checks if the first folder in the file path matches the user's clinic_id!
CREATE POLICY "Staff can access their clinic files"
ON storage.objects FOR ALL
USING (
  bucket_id = 'clinic-documents' AND
  (auth.uid() IN (
    SELECT user_id FROM public.clinic_members 
    WHERE clinic_id::text = (string_to_array(name, '/'))[1]
  ))
);