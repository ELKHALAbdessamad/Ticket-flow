-- Legacy events have no recorded organizer. Reserve 0 for unassigned ownership.
ALTER TABLE events ADD COLUMN organizer_id BIGINT NOT NULL DEFAULT 0;
CREATE INDEX idx_events_organizer ON events(organizer_id);
ALTER TABLE events ALTER COLUMN organizer_id DROP DEFAULT;
