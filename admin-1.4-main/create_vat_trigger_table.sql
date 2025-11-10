-- Create table for storing VAT trigger upload responses
-- This table stores the JSON responses from the invoice transaction register API

-- Drop table if exists (use with caution - this will delete all data)
DROP TABLE IF EXISTS vat_trigger CASCADE;

CREATE TABLE IF NOT EXISTS vat_trigger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT NOT NULL, -- Client user ID
  company_name TEXT, -- Company name from user_profiles
  files_data JSONB NOT NULL, -- Array of all files: [{document_id, file_name, file_path}, ...]
  api_response JSONB NOT NULL, -- Store the JSON response from the API
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by TEXT, -- Admin user ID who triggered
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_vat_trigger_user_id ON vat_trigger(user_id);
CREATE INDEX IF NOT EXISTS idx_vat_trigger_created_at ON vat_trigger(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vat_trigger_company_name ON vat_trigger(company_name);

-- Create GIN index for JSONB files_data column for faster queries
CREATE INDEX IF NOT EXISTS idx_vat_trigger_files_data ON vat_trigger USING GIN (files_data);

-- Enable RLS
ALTER TABLE vat_trigger ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for admins to read all triggers
CREATE POLICY "Admins can read all vat triggers"
ON vat_trigger
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to insert triggers
CREATE POLICY "Admins can insert vat triggers"
ON vat_trigger
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to update triggers
CREATE POLICY "Admins can update vat triggers"
ON vat_trigger
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_vat_trigger_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_vat_trigger_timestamp
BEFORE UPDATE ON vat_trigger
FOR EACH ROW
EXECUTE FUNCTION update_vat_trigger_updated_at();

-- Add comment to table
COMMENT ON TABLE vat_trigger IS 'Stores JSON responses from invoice transaction register API uploads (https://invoice-tr.onrender.com/upload-multiple). One record per trigger with all files.';
COMMENT ON COLUMN vat_trigger.api_response IS 'JSON response from https://invoice-tr.onrender.com/upload-multiple';
COMMENT ON COLUMN vat_trigger.company_name IS 'Company name from user_profiles table for the selected client';
COMMENT ON COLUMN vat_trigger.files_data IS 'Array of all files triggered in this batch: [{"document_id": "...", "file_name": "...", "file_path": "..."}, ...]';

