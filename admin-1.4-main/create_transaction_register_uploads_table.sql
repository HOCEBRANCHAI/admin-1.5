-- Create table for storing transaction register upload responses
-- This table stores the JSON responses from the transaction register API

-- Drop table if exists (use with caution - this will delete all data)
DROP TABLE IF EXISTS transaction_register_uploads CASCADE;

CREATE TABLE IF NOT EXISTS transaction_register_uploads (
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

-- If table already exists with UUID columns, alter them to TEXT
DO $$ 
BEGIN
  -- Check if document_id column exists and is UUID type, then alter it
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'transaction_register_uploads' 
    AND column_name = 'document_id' 
    AND data_type = 'uuid'
  ) THEN
    ALTER TABLE transaction_register_uploads 
    ALTER COLUMN document_id TYPE TEXT USING document_id::TEXT;
  END IF;

  -- Check if user_id column exists and is UUID type, then alter it
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'transaction_register_uploads' 
    AND column_name = 'user_id' 
    AND data_type = 'uuid'
  ) THEN
    ALTER TABLE transaction_register_uploads 
    ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT;
  END IF;

  -- Check if created_by column exists and is UUID type, then alter it
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'transaction_register_uploads' 
    AND column_name = 'created_by' 
    AND data_type = 'uuid'
  ) THEN
    ALTER TABLE transaction_register_uploads 
    ALTER COLUMN created_by TYPE TEXT USING created_by::TEXT;
  END IF;
END $$;

-- Optional: Add foreign key constraints if your schema supports them
-- ALTER TABLE transaction_register_uploads 
--   ADD CONSTRAINT fk_document_id FOREIGN KEY (document_id) 
--   REFERENCES financial_documents(id) ON DELETE CASCADE;
-- 
-- ALTER TABLE transaction_register_uploads 
--   ADD CONSTRAINT fk_user_id FOREIGN KEY (user_id) 
--   REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_transaction_register_uploads_document_id ON transaction_register_uploads(document_id);
CREATE INDEX IF NOT EXISTS idx_transaction_register_uploads_user_id ON transaction_register_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_transaction_register_uploads_created_at ON transaction_register_uploads(created_at DESC);

-- Enable RLS
ALTER TABLE transaction_register_uploads ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for admins to read all uploads
CREATE POLICY "Admins can read all transaction register uploads"
ON transaction_register_uploads
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to insert uploads
CREATE POLICY "Admins can insert transaction register uploads"
ON transaction_register_uploads
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create RLS policy for admins to update uploads
CREATE POLICY "Admins can update transaction register uploads"
ON transaction_register_uploads
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_transaction_register_uploads_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_transaction_register_uploads_timestamp
BEFORE UPDATE ON transaction_register_uploads
FOR EACH ROW
EXECUTE FUNCTION update_transaction_register_uploads_updated_at();

-- Add comment to table
COMMENT ON TABLE transaction_register_uploads IS 'Stores JSON responses from transaction register API uploads';
COMMENT ON COLUMN transaction_register_uploads.api_response IS 'JSON response from https://transaction-register-backend.onrender.com/upload';

