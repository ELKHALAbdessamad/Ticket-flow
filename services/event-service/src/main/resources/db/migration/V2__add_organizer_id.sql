-- Add organizer_id to events table
ALTER TABLE events
ADD COLUMN organizer_id BIGINT;

-- Set a default value for existing events (admin user ID 1)
UPDATE events
SET organizer_id = 1
WHERE organizer_id IS NULL;

-- Make it NOT NULL after setting defaults
ALTER TABLE events
ALTER COLUMN organizer_id SET NOT NULL;

-- Create index for organizer queries
CREATE INDEX idx_events_organizer ON events(organizer_id);
