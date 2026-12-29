CREATE TABLE IF NOT EXISTS ticket_groups (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    group_code VARCHAR(64) NOT NULL UNIQUE,
    booking_id BIGINT NOT NULL,
    event_id BIGINT NOT NULL,
    customer_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_ticket_group_booking_event UNIQUE (booking_id, event_id),
    INDEX idx_ticket_group_customer (customer_id),
    INDEX idx_ticket_group_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS entry_validations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    event_id BIGINT NOT NULL,
    booking_id BIGINT NULL,
    ticket_group_id BIGINT NULL,
    actor_sub VARCHAR(100) NOT NULL,
    actor_name VARCHAR(150) NOT NULL,
    mode VARCHAR(20) NOT NULL,
    consumed_count INT NOT NULL,
    remaining_after INT NOT NULL,
    event_title VARCHAR(150) NOT NULL,
    ticket_tier_name VARCHAR(100) NOT NULL,
    validated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_entry_validation_event (event_id, validated_at),
    INDEX idx_entry_validation_actor (actor_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
