#!/bin/sh
set -eu
case "$MYSQL_USER" in
  ''|*[!a-zA-Z0-9_]*) echo 'MYSQL_USER must contain only letters, digits and underscores' >&2; exit 1 ;;
esac
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
mysql -h mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS ticketflow_event;
CREATE DATABASE IF NOT EXISTS ticketflow_booking;
CREATE DATABASE IF NOT EXISTS ticketflow_customer;
GRANT ALL ON ticketflow_event.* TO '$MYSQL_USER'@'%';
GRANT ALL ON ticketflow_booking.* TO '$MYSQL_USER'@'%';
GRANT ALL ON ticketflow_customer.* TO '$MYSQL_USER'@'%';
CREATE DATABASE IF NOT EXISTS ticketflow_ticket;
GRANT ALL ON ticketflow_ticket.* TO '$MYSQL_USER'@'%';
CREATE DATABASE IF NOT EXISTS ticketflow_notification;
GRANT ALL ON ticketflow_notification.* TO '$MYSQL_USER'@'%';
CREATE DATABASE IF NOT EXISTS ticketflow_payment;
GRANT ALL ON ticketflow_payment.* TO '$MYSQL_USER'@'%';
CREATE DATABASE IF NOT EXISTS ticketflow_admin;
GRANT ALL ON ticketflow_admin.* TO '$MYSQL_USER'@'%';
SQL
