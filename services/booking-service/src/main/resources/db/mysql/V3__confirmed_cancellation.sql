CREATE TABLE booking_cancellation_requests (
    booking_id BIGINT PRIMARY KEY,
    status VARCHAR(16) NOT NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id)
) ENGINE=InnoDB;
