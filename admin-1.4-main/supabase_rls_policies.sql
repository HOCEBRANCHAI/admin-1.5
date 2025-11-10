-- RLS Policies for Transaction Register
-- These policies allow admin users to read user_roles and user_profiles
-- Fixed: Uses a security definer function to avoid infinite recursion

-- Step 1: Create a function to check if current user is admin (bypasses RLS)
CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  );
END;
$$;

-- Step 2: Enable RLS on user_roles table (if not already enabled)
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Step 3: Enable RLS on user_profiles table (if not already enabled)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Step 4: Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Admins can read all user_roles" ON user_roles;
DROP POLICY IF EXISTS "Admins can read all user_profiles" ON user_profiles;

-- Step 5: Create policy to allow admins to read all user_roles (using function to avoid recursion)
CREATE POLICY "Admins can read all user_roles"
ON user_roles
FOR SELECT
USING (is_admin_user());

-- Step 6: Create policy to allow admins to read all user_profiles (using function to avoid recursion)
CREATE POLICY "Admins can read all user_profiles"
ON user_profiles
FOR SELECT
USING (is_admin_user());

-- Note: After running this script, make sure you have users with role='client' in the user_roles table
-- You can check by running:
-- SELECT * FROM user_roles WHERE role = 'client';

