-- Historical rows may predate these snapshots.
ALTER TABLE tickets
    ADD COLUMN event_title VARCHAR(100),
    ADD COLUMN customer_name VARCHAR(100),
    ADD COLUMN customer_email VARCHAR(150),
    ADD COLUMN ticket_tier_name VARCHAR(50),
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
