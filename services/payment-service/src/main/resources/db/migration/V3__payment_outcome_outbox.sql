ALTER TABLE payments
    ADD COLUMN outcome_event_pending BOOLEAN NOT NULL DEFAULT FALSE,
    ADD INDEX idx_pending_payment_event (outcome_event_pending, id);
