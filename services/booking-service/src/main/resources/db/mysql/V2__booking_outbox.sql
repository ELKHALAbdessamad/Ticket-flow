CREATE TABLE booking_outbox (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    CONSTRAINT uk_booking_event UNIQUE (booking_id, event_type)
) ENGINE=InnoDB;
