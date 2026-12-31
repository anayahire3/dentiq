-- 1. THE BOOKING REQUESTS TABLE (Staging Area)
CREATE TABLE booking_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  preferred_date DATE NOT NULL,
  preferred_time TIME NOT NULL,
  
  -- Legal Consent (Crucial for India's DPDP Act)
  consent_accepted BOOLEAN NOT NULL DEFAULT false,
  consent_version TEXT NOT NULL,
  
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'expired')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. PERFORMANCE INDEXES
CREATE INDEX idx_booking_req_clinic ON booking_requests(clinic_id, status);

-- 3. ROW LEVEL SECURITY (RLS)
ALTER TABLE booking_requests ENABLE ROW LEVEL SECURITY;

-- Only staff can read/update these requests. 
-- Notice there is NO insert policy. The React app CANNOT insert directly. 
-- Only our secure Edge Function will be able to insert rows here!
CREATE POLICY "Staff manage booking requests" ON booking_requests FOR ALL USING (
  clinic_id IN (SELECT clinic_id FROM clinic_members WHERE user_id = auth.uid())
);

-- 4. ATTACH THE AUDIT LOG
CREATE TRIGGER booking_req_audit_trigger 
AFTER INSERT OR UPDATE OR DELETE ON booking_requests 
FOR EACH ROW EXECUTE FUNCTION process_audit_log();