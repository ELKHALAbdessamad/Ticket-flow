-- Run after Flyway migrations on ticketflow_event, in a single MySQL session.
-- Optional: set @ticketflow_demo_organizer_id to a verified demo organizer's Customer Service ID before sourcing this file.
-- With no organizer ID, only the reference data are inserted. Existing rows are preserved.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_as_cs;
USE ticketflow_event;

CREATE TEMPORARY TABLE ticketflow_demo_venues (
  seq INT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(300) NOT NULL,
  city VARCHAR(100) NOT NULL,
  capacity INT NOT NULL
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs;

INSERT INTO ticketflow_demo_venues (seq, name, address, city, capacity) VALUES
(1, '[TF-DEMO] Salle 01', 'Quartier Agdal', 'Rabat', 160),
(2, '[TF-DEMO] Salle 02', 'Quartier Hassan', 'Rabat', 180),
(3, '[TF-DEMO] Salle 03', 'Quartier Maarif', 'Casablanca', 200),
(4, '[TF-DEMO] Salle 04', 'Quartier Anfa', 'Casablanca', 220),
(5, '[TF-DEMO] Salle 05', 'Quartier Guéliz', 'Marrakech', 240),
(6, '[TF-DEMO] Salle 06', 'Quartier Hivernage', 'Marrakech', 260),
(7, '[TF-DEMO] Salle 07', 'Quartier Malabata', 'Tanger', 280),
(8, '[TF-DEMO] Salle 08', 'Quartier Iberia', 'Tanger', 300),
(9, '[TF-DEMO] Salle 09', 'Quartier Ville Nouvelle', 'Fès', 320),
(10, '[TF-DEMO] Salle 10', 'Quartier Agdal', 'Fès', 340),
(11, '[TF-DEMO] Salle 11', 'Quartier Talborjt', 'Agadir', 360),
(12, '[TF-DEMO] Salle 12', 'Quartier Centre', 'Oujda', 380),
(13, '[TF-DEMO] Salle 13', 'Quartier Hamria', 'Meknès', 400),
(14, '[TF-DEMO] Salle 14', 'Quartier Centre', 'Tétouan', 420),
(15, '[TF-DEMO] Salle 15', 'Quartier Médina', 'Essaouira', 440);

START TRANSACTION;

INSERT INTO categories (name, description)
SELECT seed.name, seed.description
FROM (
  SELECT 'TECHNOLOGY' AS name, 'Technologie et innovation' AS description
  UNION ALL SELECT 'WORKSHOP', 'Ateliers'
  UNION ALL SELECT 'CULTURE', 'Rencontres culturelles'
  UNION ALL SELECT 'TALKS', 'Conférences et rencontres'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.name = seed.name);

INSERT INTO venues (name, address, city, country, description, capacity)
SELECT v.name, v.address, v.city, 'Maroc', 'Lieu synthétique pour la démonstration TicketFlow', v.capacity
FROM ticketflow_demo_venues v
WHERE NOT EXISTS (SELECT 1 FROM venues existing WHERE existing.name = v.name AND existing.city = v.city);

SET @ticketflow_demo_start = UTC_DATE() + INTERVAL 45 DAY;

INSERT INTO events (title, description, start_date_time, end_date_time, status, venue_id, category_id, capacity, organizer_id)
SELECT CONCAT('[TF-DEMO] ', category_names.name, ' ', LPAD(seed.seq + 15 * demo_slot.slot, 2, '0')),
       'Événement synthétique TicketFlow',
       TIMESTAMP(DATE_ADD(@ticketflow_demo_start, INTERVAL (seed.seq + 15 * demo_slot.slot) DAY), '18:00:00'),
       TIMESTAMP(DATE_ADD(@ticketflow_demo_start, INTERVAL (seed.seq + 15 * demo_slot.slot) DAY), '20:00:00'),
       'DRAFT', venue.id, category_names.id, 120, @ticketflow_demo_organizer_id
FROM ticketflow_demo_venues seed
JOIN venues venue ON venue.id = (
  SELECT MIN(v.id) FROM venues v WHERE v.name = seed.name AND v.city = seed.city AND v.capacity >= 120
)
CROSS JOIN (SELECT 0 AS slot UNION ALL SELECT 1) AS demo_slot
JOIN categories category_names ON category_names.name = ELT(
  1 + MOD(seed.seq + 15 * demo_slot.slot - 1, 12),
  'CONCERT', 'SPORTS', 'THEATER', 'CONFERENCE', 'EXHIBITION', 'FESTIVAL',
  'COMEDY', 'CINEMA', 'TECHNOLOGY', 'WORKSHOP', 'CULTURE', 'TALKS'
)
WHERE @ticketflow_demo_organizer_id > 0
  AND NOT EXISTS (
    SELECT 1 FROM events e
    WHERE e.title = CONCAT('[TF-DEMO] ', category_names.name, ' ', LPAD(seed.seq + 15 * demo_slot.slot, 2, '0'))
  );

INSERT INTO ticket_tiers (event_id, name, description, price, quantity, sales_start_date, sales_end_date)
SELECT e.id, seed.name, 'Tarif de démonstration TicketFlow', seed.price, seed.quantity,
       e.start_date_time - INTERVAL 60 DAY, e.start_date_time - INTERVAL 1 HOUR
FROM events e
CROSS JOIN (
  SELECT 'Standard' AS name, 100.00 AS price, 70 AS quantity
  UNION ALL SELECT 'VIP', 185.00, 25
  UNION ALL SELECT 'Réduit', 65.00, 25
) AS seed
WHERE e.organizer_id = @ticketflow_demo_organizer_id
  AND e.title LIKE '[TF-DEMO] %' AND e.description = 'Événement synthétique TicketFlow'
  AND e.status = 'DRAFT'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id)
  AND e.capacity >= 120;

COMMIT;

SELECT COUNT(*) AS categories FROM categories;
SELECT COUNT(*) AS demo_venues FROM venues WHERE name LIKE '[TF-DEMO] %';
SELECT COUNT(*) AS demo_events FROM events WHERE title LIKE '[TF-DEMO] %';
SELECT COUNT(*) AS demo_tiers FROM ticket_tiers t JOIN events e ON e.id = t.event_id WHERE e.title LIKE '[TF-DEMO] %';

DROP TEMPORARY TABLE ticketflow_demo_venues;
