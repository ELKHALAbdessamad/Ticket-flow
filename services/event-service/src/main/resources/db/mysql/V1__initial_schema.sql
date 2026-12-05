-- Create categories table
CREATE TABLE categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(1000),
    CONSTRAINT uk_categories_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

-- Create venues table
CREATE TABLE venues (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(300) NOT NULL,
    city VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    description VARCHAR(2000),
    capacity INT NOT NULL,
    CONSTRAINT chk_venues_capacity CHECK (capacity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_venues_city ON venues(city);
CREATE INDEX idx_venues_name ON venues(name);

-- Create events table
CREATE TABLE events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    start_date_time DATETIME(6) NOT NULL,
    end_date_time DATETIME(6) NOT NULL,
    image_url VARCHAR(2048),
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    venue_id BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    capacity INT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_events_venue FOREIGN KEY (venue_id) REFERENCES venues(id),
    CONSTRAINT fk_events_category FOREIGN KEY (category_id) REFERENCES categories(id),
    CONSTRAINT chk_events_capacity CHECK (capacity > 0),
    CONSTRAINT chk_events_dates CHECK (start_date_time < end_date_time),
    CONSTRAINT chk_events_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_events_status ON events(status);
CREATE INDEX idx_events_category ON events(category_id);
CREATE INDEX idx_events_venue ON events(venue_id);
CREATE INDEX idx_events_start_date ON events(start_date_time);
CREATE INDEX idx_events_title ON events(title);

-- Create ticket_tiers table
CREATE TABLE ticket_tiers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_id BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(1000),
    price NUMERIC(10, 2) NOT NULL,
    quantity INT NOT NULL,
    sales_start_date DATETIME(6) NOT NULL,
    sales_end_date DATETIME(6) NOT NULL,
    CONSTRAINT fk_ticket_tiers_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    CONSTRAINT chk_ticket_tiers_price CHECK (price >= 0),
    CONSTRAINT chk_ticket_tiers_quantity CHECK (quantity > 0),
    CONSTRAINT chk_ticket_tiers_dates CHECK (sales_start_date < sales_end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

CREATE INDEX idx_ticket_tiers_event ON ticket_tiers(event_id);
CREATE INDEX idx_ticket_tiers_price ON ticket_tiers(price);

-- Insert sample categories
INSERT INTO categories (name, description) VALUES
('CONCERT', 'Live music performances'),
('SPORTS', 'Sporting events and matches'),
('THEATER', 'Theater plays and performances'),
('CONFERENCE', 'Professional conferences and seminars'),
('EXHIBITION', 'Art exhibitions and galleries'),
('FESTIVAL', 'Cultural and music festivals'),
('COMEDY', 'Stand-up comedy and humor shows'),
('CINEMA', 'Movie screenings and film festivals');

-- Insert sample venues
INSERT INTO venues (name, address, city, country, description, capacity) VALUES
('AccorHotels Arena', '8 Boulevard de Bercy', 'Paris', 'France', 'Multi-purpose indoor arena in Paris', 20300),
('Stade de France', 'Avenue Jules Rimet', 'Saint-Denis', 'France', 'National stadium of France', 81338),
('Olympia', '28 Boulevard des Capucines', 'Paris', 'France', 'Historic music hall in Paris', 1996),
('Zénith Paris', '211 Avenue Jean Jaurès', 'Paris', 'France', 'Large concert hall in La Villette', 6293),
('Théâtre du Châtelet', '1 Place du Châtelet', 'Paris', 'France', 'Theatre and opera house', 2010),
('La Cigale', '120 Boulevard de Rochechouart', 'Paris', 'France', 'Concert hall in Montmartre', 1389);
