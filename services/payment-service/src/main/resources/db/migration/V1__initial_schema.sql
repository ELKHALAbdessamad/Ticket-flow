-- Payment Service Schema
-- Version: 1.0
-- Description: Initial schema for payment service with payments and payment attempts

CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payment_reference VARCHAR(36) NOT NULL UNIQUE,
    booking_id BIGINT NOT NULL,
    customer_id BIGINT NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(20) NOT NULL,
    method VARCHAR(20) NOT NULL,
    transaction_id VARCHAR(100),
    idempotency_key VARCHAR(36),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    version BIGINT NOT NULL DEFAULT 0,
    
    INDEX idx_payment_reference (payment_reference),
    INDEX idx_booking_id (booking_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_status (status),
    INDEX idx_idempotency_key (idempotency_key),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_attempts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payment_id BIGINT NOT NULL,
    attempt_number INT NOT NULL,
    status VARCHAR(20) NOT NULL,
    gateway_transaction_id VARCHAR(100),
    error_message VARCHAR(500),
    error_code VARCHAR(50),
    attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    gateway_response TEXT,
    
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
    INDEX idx_payment_id (payment_id),
    INDEX idx_attempted_at (attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sample data for testing
INSERT INTO payments (payment_reference, booking_id, customer_id, amount, currency, status, method, idempotency_key, created_at, updated_at, version)
VALUES 
    ('PAY-TEST-001', 1, 1, 150.00, 'EUR', 'SUCCESS', 'CREDIT_CARD', 'test-idempotency-001', NOW(), NOW(), 0),
    ('PAY-TEST-002', 2, 2, 85.50, 'EUR', 'PENDING', 'DEBIT_CARD', 'test-idempotency-002', NOW(), NOW(), 0);
