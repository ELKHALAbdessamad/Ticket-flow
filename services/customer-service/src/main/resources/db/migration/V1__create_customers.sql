CREATE TABLE customers (
    id BIGSERIAL PRIMARY KEY,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMP WITH TIME ZONE,
    version BIGINT NOT NULL DEFAULT 0,
    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    sms_notifications BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_language VARCHAR(35) NOT NULL DEFAULT 'fr',
    CONSTRAINT uk_customers_email UNIQUE (email)
);

CREATE TABLE customer_favorite_categories (
    customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL,
    PRIMARY KEY (customer_id, category_id)
);

CREATE TABLE customer_favorite_cities (
    customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    city VARCHAR(100) NOT NULL,
    PRIMARY KEY (customer_id, city)
);
