-- Add ownerId column to events table
ALTER TABLE events ADD COLUMN owner_id BIGINT NOT NULL DEFAULT 0;

-- After running this migration, you must update existing events with actual owner IDs
-- For now, 0 is a placeholder indicating "owner unknown" - consider these events as requiring manual review
