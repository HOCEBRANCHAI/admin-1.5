-- Fix infinite recursion in RLS policies
-- Run this in Supabase SQL Editor

-- Step 1: Create a function to check if current user is admin (bypasses RLS)
-- This function uses SECURITY DEFINER to bypass RLS and avoid recursion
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

-- Step 2: Drop the problematic policy that causes recursion
DROP POLICY IF EXISTS "Admins can read all user_roles" ON user_roles;
DROP POLICY IF EXISTS "Admins can read all user_profiles" ON user_profiles;

-- Step 3: Recreate the policies using the function (this avoids recursion)
CREATE POLICY "Admins can read all user_roles"
ON user_roles
FOR SELECT
USING (is_admin_user());

CREATE POLICY "Admins can read all user_profiles"
ON user_profiles
FOR SELECT
USING (is_admin_user());

-- Your existing policies (for users to manage their own roles) will remain:
-- - "Allow authenticated users to insert their role" (INSERT)
-- - "Allow users to see their role" (SELECT for authenticated)
-- - "Users can create their own role" (INSERT)
-- - "Users can update their own role" (UPDATE)
-- - "Users can view their own role" (SELECT)

-- Note: The function is_admin_user() bypasses RLS, so it can safely check 
-- if the current user is an admin without causing infinite recursion.

