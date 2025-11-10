-- Migration script to update vat_trigger table structure
-- This script migrates from the old structure (separate columns) to the new structure (files_data JSONB array)
-- Run this if you have existing data and want to preserve it

-- Step 1: Add the new files_data column
ALTER TABLE vat_trigger 
ADD COLUMN IF NOT EXISTS files_data JSONB;

-- Step 2: Migrate existing data to files_data format
-- Convert existing document_id, file_name, file_path to JSONB array format
UPDATE vat_trigger
SET files_data = jsonb_build_array(
  jsonb_build_object(
    'document_id', document_id,
    'file_name', file_name,
    'file_path', file_path
  )
)
WHERE files_data IS NULL AND document_id IS NOT NULL;

-- Step 3: Make files_data NOT NULL after migration
-- First, set a default for any remaining NULL values
UPDATE vat_trigger
SET files_data = '[]'::jsonb
WHERE files_data IS NULL;

ALTER TABLE vat_trigger
ALTER COLUMN files_data SET NOT NULL;

-- Step 4: Drop old columns (optional - uncomment if you want to remove them)
-- ALTER TABLE vat_trigger DROP COLUMN IF EXISTS document_id;
-- ALTER TABLE vat_trigger DROP COLUMN IF EXISTS file_name;
-- ALTER TABLE vat_trigger DROP COLUMN IF EXISTS file_path;

-- Step 5: Drop old indexes that are no longer needed
DROP INDEX IF EXISTS idx_vat_trigger_document_id;
DROP INDEX IF EXISTS idx_vat_trigger_unique_document;

-- Step 6: Create GIN index for JSONB files_data column for faster queries
CREATE INDEX IF NOT EXISTS idx_vat_trigger_files_data ON vat_trigger USING GIN (files_data);

-- Step 7: Update table comment
COMMENT ON TABLE vat_trigger IS 'Stores JSON responses from invoice transaction register API uploads (https://invoice-tr.onrender.com/upload-multiple). One record per trigger with all files.';
COMMENT ON COLUMN vat_trigger.files_data IS 'Array of all files triggered in this batch: [{"document_id": "...", "file_name": "...", "file_path": "..."}, ...]';


