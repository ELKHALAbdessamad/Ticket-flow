-- Initialize all required databases
CREATE DATABASE IF NOT EXISTS ticketflow_customer;
CREATE DATABASE IF NOT EXISTS ticketflow_event;
CREATE DATABASE IF NOT EXISTS ticketflow_booking;
CREATE DATABASE IF NOT EXISTS ticketflow_payment;
CREATE DATABASE IF NOT EXISTS ticketflow_ticket;
CREATE DATABASE IF NOT EXISTS ticketflow_notification;
CREATE DATABASE IF NOT EXISTS admin_db;

-- Grant privileges to ticketflow user
GRANT ALL PRIVILEGES ON ticketflow_customer.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON ticketflow_event.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON ticketflow_booking.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON ticketflow_payment.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON ticketflow_ticket.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON ticketflow_notification.* TO 'ticketflow'@'%';
GRANT ALL PRIVILEGES ON admin_db.* TO 'ticketflow'@'%';

FLUSH PRIVILEGES;
