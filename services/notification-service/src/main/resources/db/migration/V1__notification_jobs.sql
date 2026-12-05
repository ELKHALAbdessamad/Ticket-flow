CREATE TABLE notification_jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    kind VARCHAR(40) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    next_attempt_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    attempts INT NOT NULL DEFAULT 0,
    CONSTRAINT uk_notification_booking_kind UNIQUE (booking_id, kind),
    INDEX idx_notification_due (status, next_attempt_at, id)
) ENGINE=InnoDB;
