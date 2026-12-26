-- 1. THE AUDIT LOGS TABLE
-- This stores the "who, what, and when", but NOT the raw medical data (to save space and protect privacy).
CREATE TABLE audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- The user who made the change
  table_name TEXT NOT NULL, -- Which table was changed (e.g., 'patients')
  record_id UUID NOT NULL, -- The ID of the specific row that was changed
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. ROW LEVEL SECURITY (RLS)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Policy: Only Dentists can VIEW the audit logs for their clinic.
-- Receptionists and Owners cannot see this table.
CREATE POLICY "Dentists can view their clinic audit logs"
ON audit_logs FOR SELECT
USING (
  clinic_id IN (
    SELECT clinic_id FROM clinic_members 
    WHERE user_id = auth.uid() AND role = 'dentist'
  )
);
-- Notice there are NO policies for INSERT, UPDATE, or DELETE! 
-- This means the React app is 100% blocked from modifying the audit log. It is append-only.

-- 3. THE AUTOMATIC TRIGGER FUNCTION
-- This is the "tripwire" script that runs when data changes.
CREATE OR REPLACE FUNCTION process_audit_log()
RETURNS TRIGGER
SECURITY DEFINER SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  current_user_id UUID := auth.uid();
  current_clinic_id UUID;
BEGIN
  -- Find out the clinic_id of the row being changed
  IF (TG_OP = 'DELETE') THEN
    current_clinic_id := OLD.clinic_id;
  ELSE
    current_clinic_id := NEW.clinic_id;
  END IF;

  -- Insert the log entry automatically!
  INSERT INTO audit_logs (clinic_id, user_id, table_name, record_id, action)
  VALUES (
    current_clinic_id,
    current_user_id,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP
  );

  IF (TG_OP = 'DELETE') THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. ATTACH THE TRIPWIRE TO THE PATIENTS TABLE
CREATE TRIGGER patients_audit_trigger
AFTER INSERT OR UPDATE OR DELETE ON patients
FOR EACH ROW EXECUTE FUNCTION process_audit_log();