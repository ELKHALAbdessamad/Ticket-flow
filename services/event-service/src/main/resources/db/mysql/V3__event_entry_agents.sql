CREATE TABLE IF NOT EXISTS event_entry_agents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_id BIGINT NOT NULL,
    agent_sub VARCHAR(100) NOT NULL,
    agent_username VARCHAR(150) NOT NULL,
    agent_email VARCHAR(255) NULL,
    assigned_by_sub VARCHAR(100) NOT NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_event_entry_agent_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
    CONSTRAINT uq_event_entry_agent UNIQUE (event_id, agent_sub),
    INDEX idx_entry_agent_sub (agent_sub),
    INDEX idx_entry_agent_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
