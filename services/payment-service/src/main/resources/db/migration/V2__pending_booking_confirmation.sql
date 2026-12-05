ALTER TABLE payments ADD COLUMN confirmation_pending BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX idx_pending_confirmation ON payments (confirmation_pending, id);
