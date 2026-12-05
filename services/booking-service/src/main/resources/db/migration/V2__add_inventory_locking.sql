-- Add index for optimistic locking performance
CREATE INDEX idx_inventory_version ON ticket_inventory(version);

-- Add index for expired bookings scan
CREATE INDEX idx_bookings_pending_expired ON bookings(expires_at)
WHERE status = 'PENDING_PAYMENT';

-- Add comments for documentation
COMMENT ON TABLE bookings IS 'Customer reservations with lifecycle management';
COMMENT ON TABLE booking_lines IS 'Individual ticket selections within a booking';
COMMENT ON TABLE ticket_inventory IS 'Real-time seat availability per ticket tier';
COMMENT ON TABLE booking_idempotency IS 'Prevents duplicate bookings from retried requests';

COMMENT ON COLUMN bookings.booking_reference IS 'Unique customer-facing reference (UUID)';
COMMENT ON COLUMN bookings.expires_at IS 'Automatic expiration for unpaid reservations';
COMMENT ON COLUMN bookings.version IS 'Optimistic locking version';

COMMENT ON COLUMN ticket_inventory.reserved_quantity IS 'Temporarily held by pending bookings';
COMMENT ON COLUMN ticket_inventory.sold_quantity IS 'Confirmed and paid';
COMMENT ON COLUMN ticket_inventory.version IS 'Optimistic locking to prevent overselling';
