ALTER TABLE processed_booking_events
    ADD COLUMN ticket_event_pending BOOLEAN NOT NULL DEFAULT FALSE,
    ADD INDEX idx_pending_ticket_event (ticket_event_pending, booking_id);
