-- Create table for storing invoice register upload responses
-- This table stores the JSON responses from the transaction register API for invoices

-- Drop table if exists (use with caution - this will delete all data)
DROP TABLE IF EXISTS invoice_register_uploads CASCADE;

CREATE TABLE IF NOT EXISTS invoice_register_uploads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id TEXT, -- Can be UUID or INTEGER (stored as TEXT for flexibility)
  user_id TEXT NOT NULL, -- Can be UUID or other identifier (stored as TEXT for flexibility)
  file_name TEXT NOT NULL,
  file_path TEXT,
  api_response JSONB NOT NULL, -- Store the JSON response from the API
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by TEXT, -- Can be UUID or other identifier (stored as TEXT for flexibility)
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_invoice_register_uploads_document_id ON invoice_register_uploads(document_id);
CREATE INDEX IF NOT EXISTS idx_invoice_register_uploads_user_id ON invoice_register_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_invoice_register_uploads_created_at ON invoice_register_uploads(created_at DESC);

-- Enable RLS
ALTER TABLE invoice_register_uploads ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for admins to read all uploads
CREATE POLICY "Admins can read all invoice register uploads"
ON invoice_register_uploads
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to insert uploads
CREATE POLICY "Admins can insert invoice register uploads"
ON invoice_register_uploads
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to update uploads
CREATE POLICY "Admins can update invoice register uploads"
ON invoice_register_uploads
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_invoice_register_uploads_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_invoice_register_uploads_timestamp
BEFORE UPDATE ON invoice_register_uploads
FOR EACH ROW
EXECUTE FUNCTION update_invoice_register_uploads_updated_at();

-- Add comment to table
COMMENT ON TABLE invoice_register_uploads IS 'Stores JSON responses from transaction register API uploads for invoices';
COMMENT ON COLUMN invoice_register_uploads.api_response IS 'JSON response from https://transaction-register-backend.onrender.com/upload';

