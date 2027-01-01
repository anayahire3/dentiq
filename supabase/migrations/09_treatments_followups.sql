-- 1. MULTI-VISIT TREATMENTS TABLE
CREATE TABLE treatments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  procedure_name TEXT NOT NULL,
  total_sittings INT DEFAULT 1,
  completed_sittings INT DEFAULT 0,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. FOLLOW-UP TASKS TABLE
CREATE TABLE follow_ups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  reason TEXT NOT NULL, -- e.g., "Schedule Sitting 2", "6-month recall", "Missed Appointment"
  due_date DATE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. INDEXES
CREATE INDEX idx_treatments_patient ON treatments(patient_id);
CREATE INDEX idx_followups_clinic ON follow_ups(clinic_id, status, due_date);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;

-- Dentists manage treatments. Receptionists get 0 rows.
CREATE POLICY "Dentists manage treatments" ON treatments FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);

-- BOTH Dentists and Receptionists manage follow-ups (Receptionists do the calling!)
CREATE POLICY "Staff manage followups" ON follow_ups FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid())
);

-- ==========================================
-- THE AUTOMATED NO-SHOW TRIGGER
-- ==========================================
-- If a receptionist changes an appointment status to "No-show", 
-- this instantly creates a follow-up task to call them tomorrow!
CREATE OR REPLACE FUNCTION auto_generate_noshow_followup() 
RETURNS TRIGGER 
SECURITY DEFINER SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'No-show' AND OLD.status != 'No-show' THEN
    INSERT INTO follow_ups (clinic_id, patient_id, reason, due_date)
    VALUES (
      NEW.clinic_id, 
      NEW.patient_id, 
      'Missed Appointment (No-show) - Please call to reschedule.', 
      CURRENT_DATE + INTERVAL '1 day'
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_noshow_followup
AFTER UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION auto_generate_noshow_followup();

-- ==========================================
-- ATTACH THE AUDIT LOG
-- ==========================================
CREATE TRIGGER treatments_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON treatments FOR EACH ROW EXECUTE FUNCTION process_audit_log();
CREATE TRIGGER followups_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON follow_ups FOR EACH ROW EXECUTE FUNCTION process_audit_log();