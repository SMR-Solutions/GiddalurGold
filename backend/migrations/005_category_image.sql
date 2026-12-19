-- Add optional category image URL (stored on ImageKit)
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS image_url TEXT;
