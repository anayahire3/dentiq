-- 1. ENABLE THE TIME-RANGE EXTENSION
-- This gives Postgres the superpower to understand overlapping blocks of time!
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. CREATE THE APPOINTMENTS TABLE
CREATE TABLE appointments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  
  -- We store exact dates and times in UTC, but they convert to Indian Standard Time in the UI
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  
  status TEXT NOT NULL DEFAULT 'Scheduled' 
    CHECK (status IN ('Requested', 'Scheduled', 'Completed', 'No-show', 'Cancelled')),
  
  reason TEXT, -- Short note about why they are coming
  contact_email TEXT, -- Stored per appointment for reminders
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. THE DOUBLE-BOOKING IRON WALL
-- This constraint checks if the same provider in the same clinic has an overlapping time.
-- We intentionally ignore 'Cancelled', 'No-show', and 'Requested' statuses, because those slots are technically free!
ALTER TABLE appointments ADD CONSTRAINT prevent_double_booking 
EXCLUDE USING gist (
  clinic_id WITH =, 
  provider_id WITH =, 
  tstzrange(start_time, end_time) WITH &&
) 
WHERE (status IN ('Scheduled', 'Completed'));

-- 4. PERFORMANCE INDEXES (Fast calendar loading)
CREATE INDEX idx_appointments_clinic_time ON appointments(clinic_id, start_time);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_provider ON appointments(provider_id);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- Both Dentists and Receptionists can manage appointments for their clinic
CREATE POLICY "Staff can manage appointments" ON appointments FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid())
);

-- ==========================================
-- ATTACH THE AUDIT LOG
-- ==========================================
CREATE TRIGGER appointments_audit_trigger 
AFTER INSERT OR UPDATE OR DELETE ON appointments 
FOR EACH ROW EXECUTE FUNCTION process_audit_log();