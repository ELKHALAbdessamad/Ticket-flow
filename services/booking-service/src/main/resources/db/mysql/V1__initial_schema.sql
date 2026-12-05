-- Create bookings table
CREATE TABLE bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_reference VARCHAR(36) NOT NULL UNIQUE,
    customer_id BIGINT NOT NULL,
    status VARCHAR(24) NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    confirmed_at DATETIME(6),
    cancelled_at DATETIME(6),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_bookings_status CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'CANCELLED', 'PAYMENT_FAILED')),
    CONSTRAINT chk_bookings_total_amount CHECK (total_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_bookings_customer_history ON bookings(customer_id, created_at DESC, id DESC);
CREATE INDEX idx_bookings_customer_status ON bookings(customer_id, status);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_created_at ON bookings(created_at);
CREATE INDEX idx_bookings_expires_at ON bookings(expires_at);

-- Create booking_lines table
CREATE TABLE booking_lines (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    event_id BIGINT NOT NULL,
    ticket_tier_id BIGINT NOT NULL,
    event_title VARCHAR(255) NOT NULL,
    ticket_tier_name VARCHAR(255) NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL,
    quantity INT NOT NULL,
    CONSTRAINT fk_booking_lines_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT chk_booking_lines_quantity CHECK (quantity > 0),
    CONSTRAINT chk_booking_lines_unit_price CHECK (unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_booking_lines_booking ON booking_lines(booking_id);
CREATE INDEX idx_booking_lines_event ON booking_lines(event_id);
CREATE INDEX idx_booking_lines_tier ON booking_lines(ticket_tier_id);

-- Create ticket_inventory table
CREATE TABLE ticket_inventory (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_id BIGINT NOT NULL,
    ticket_tier_id BIGINT NOT NULL,
    total_quantity INT NOT NULL,
    reserved_quantity INT NOT NULL DEFAULT 0,
    sold_quantity INT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uk_inventory_event_tier UNIQUE (event_id, ticket_tier_id),
    CONSTRAINT chk_inventory_total_quantity CHECK (total_quantity >= 0),
    CONSTRAINT chk_inventory_reserved_quantity CHECK (reserved_quantity >= 0),
    CONSTRAINT chk_inventory_sold_quantity CHECK (sold_quantity >= 0),
    CONSTRAINT chk_inventory_quantities CHECK (reserved_quantity + sold_quantity <= total_quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_inventory_event ON ticket_inventory(event_id);
CREATE INDEX idx_inventory_tier ON ticket_inventory(ticket_tier_id);

-- Create booking_idempotency table
CREATE TABLE booking_idempotency (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    customer_id BIGINT NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    booking_id BIGINT NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    CONSTRAINT uk_idempotency_customer_key UNIQUE (customer_id, idempotency_key),
    CONSTRAINT fk_idempotency_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_idempotency_customer ON booking_idempotency(customer_id);
