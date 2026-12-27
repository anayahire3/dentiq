-- 1. ADD NEW COLUMNS TO THE CLINICS TABLE
ALTER TABLE clinics 
ADD COLUMN address TEXT,
ADD COLUMN phone TEXT,
ADD COLUMN default_slot_length_minutes INT DEFAULT 30,
ADD COLUMN booking_link_enabled BOOLEAN DEFAULT false,
ADD COLUMN reminder_lead_hours INT DEFAULT 6,
ADD COLUMN grievance_contact TEXT;

-- 2. PROVIDERS TABLE (The doctors taking appointments)
CREATE TABLE providers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  title TEXT, -- e.g., "Senior Orthodontist"
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. WORKING HOURS
CREATE TABLE provider_working_hours (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun, 1=Mon, etc.
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_working BOOLEAN DEFAULT true,
  UNIQUE(provider_id, day_of_week)
);

-- 4. CLINIC HOLIDAYS (Days the clinic is closed)
CREATE TABLE clinic_holidays (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  closed_date DATE NOT NULL,
  description TEXT,
  UNIQUE(clinic_id, closed_date)
);

-- 5. PERFORMANCE INDEXES
CREATE INDEX idx_providers_clinic ON providers(clinic_id);
CREATE INDEX idx_holidays_clinic ON clinic_holidays(clinic_id);
CREATE INDEX idx_working_hours_clinic ON provider_working_hours(clinic_id);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_working_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_holidays ENABLE ROW LEVEL SECURITY;

-- ALL STAFF (Dentists & Receptionists) can READ settings to book appointments:
CREATE POLICY "Staff can view providers" ON providers FOR SELECT USING (clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid()));
CREATE POLICY "Staff can view working hours" ON provider_working_hours FOR SELECT USING (clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid()));
CREATE POLICY "Staff can view holidays" ON clinic_holidays FOR SELECT USING (clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid()));

-- ONLY DENTISTS can UPDATE settings:
CREATE POLICY "Dentists can update clinic details" ON clinics FOR UPDATE USING (
  id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);
CREATE POLICY "Dentists manage providers" ON providers FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);
CREATE POLICY "Dentists manage working hours" ON provider_working_hours FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);
CREATE POLICY "Dentists manage holidays" ON clinic_holidays FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid() AND role = 'dentist')
);

-- ==========================================
-- ATTACH THE AUDIT LOG
-- ==========================================
CREATE TRIGGER clinics_audit_trigger AFTER UPDATE ON clinics FOR EACH ROW EXECUTE FUNCTION process_audit_log();
CREATE TRIGGER providers_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON providers FOR EACH ROW EXECUTE FUNCTION process_audit_log();
CREATE TRIGGER holidays_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON clinic_holidays FOR EACH ROW EXECUTE FUNCTION process_audit_log();
CREATE TRIGGER hours_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON provider_working_hours FOR EACH ROW EXECUTE FUNCTION process_audit_log();