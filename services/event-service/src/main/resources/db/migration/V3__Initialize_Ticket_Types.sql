-- Initialize standard ticket types as ADMIN-managed reference data
-- These types are used by organizers when creating events

CREATE TABLE IF NOT EXISTS ticket_type_templates (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(500),
    base_price_percentage INT DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert standard ticket types
INSERT IGNORE INTO ticket_type_templates (name, description, base_price_percentage) VALUES
('Normal', 'Standard ticket at regular price', 100),
('VIP', 'Premium ticket with benefits', 150),
('VVIP', 'Ultra-premium ticket with exclusive access', 200);

-- Add admin_managed flag to events table if not exists (tracks if organizer used predefined types)
-- (Optional - for future auditing)
