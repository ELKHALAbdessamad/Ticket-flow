CREATE TABLE IF NOT EXISTS support_incidents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    customer_sub VARCHAR(100) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    reference_code VARCHAR(100) NULL,
    category VARCHAR(40) NOT NULL,
    subject VARCHAR(150) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    resolution_note VARCHAR(1500) NULL,
    assigned_to VARCHAR(150) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_support_status (status, created_at),
    INDEX idx_support_customer (customer_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
