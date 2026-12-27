-- 1. PLATFORM ADMINS TABLE
-- A highly restricted table just for the super-admin (you).
CREATE TABLE platform_admins (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. ROW LEVEL SECURITY
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;

-- Policy: An admin can only see their own record. 
-- No one else can read this table.
CREATE POLICY "Admins can view their own record"
ON platform_admins FOR SELECT
USING (auth.uid() = id);