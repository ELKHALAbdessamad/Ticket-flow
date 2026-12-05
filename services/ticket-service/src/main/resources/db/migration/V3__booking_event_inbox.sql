CREATE TABLE processed_booking_events (
    booking_id BIGINT NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    PRIMARY KEY (booking_id, event_type)
) ENGINE=InnoDB;
