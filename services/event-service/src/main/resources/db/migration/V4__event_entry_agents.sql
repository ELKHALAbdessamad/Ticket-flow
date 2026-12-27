CREATE TABLE IF NOT EXISTS event_entry_agents (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    agent_sub VARCHAR(100) NOT NULL,
    agent_username VARCHAR(150) NOT NULL,
    agent_email VARCHAR(255),
    assigned_by_sub VARCHAR(100) NOT NULL,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_event_entry_agent UNIQUE (event_id, agent_sub)
);

CREATE INDEX IF NOT EXISTS idx_entry_agent_sub ON event_entry_agents (agent_sub);
CREATE INDEX IF NOT EXISTS idx_entry_agent_event ON event_entry_agents (event_id);
