-- Add optional shop profile photo URL (stored on ImageKit)
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS photo_url TEXT;
