-- 1. UPGRADE THE PATIENTS TABLE
ALTER TABLE patients 
ADD COLUMN dob DATE,
ADD COLUMN gender TEXT CHECK (gender IN ('Male', 'Female', 'Other')),
ADD COLUMN address TEXT;

-- 2. CREATE MEDICAL HISTORIES TABLE (Highly Secure)
CREATE TABLE medical_histories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE UNIQUE,
  allergies TEXT,
  medical_conditions TEXT,
  current_medications TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. INDEXES FOR FAST SEARCHING
CREATE INDEX idx_medical_histories_clinic ON medical_histories(clinic_id);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE medical_histories ENABLE ROW LEVEL SECURITY;

-- Dentists have FULL control (View, Insert, Update)
CREATE POLICY "Dentists manage medical histories" ON medical_histories FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);

-- Receptionists can ONLY VIEW (Read-only) to see allergy alerts
CREATE POLICY "Receptionists can view medical histories" ON medical_histories FOR SELECT USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'receptionist')
);

-- ==========================================
-- ATTACH THE AUDIT LOG
-- ==========================================
CREATE TRIGGER medical_history_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON medical_histories FOR EACH ROW EXECUTE FUNCTION process_audit_log();