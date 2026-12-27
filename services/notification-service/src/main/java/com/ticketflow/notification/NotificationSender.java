package com.ticketflow.notification;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.web.client.HttpClientErrorException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import jakarta.mail.MessagingException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.MimeMessageHelper;
import java.time.Duration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

@Component
class NotificationSender {
    private static final Logger LOG = LoggerFactory.getLogger(NotificationSender.class);

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final JavaMailSender mail;
    private final RestClient bookings;
    private final RestClient customers;
    private final RestClient events;
    private final String ticketUrl;
    private final Duration retryDelay;

    NotificationSender(JdbcTemplate jdbc, TransactionTemplate transaction, JavaMailSender mail,
                       RestClient.Builder http,
                       @Value("${BOOKING_SERVICE_URL:http://localhost:8083}") String bookingUrl,
                       @Value("${CUSTOMER_SERVICE_URL:http://localhost:8084}") String customerUrl,
                       @Value("${EVENT_SERVICE_URL:http://localhost:8082}") String eventUrl,
                       @Value("${TICKET_PUBLIC_URL:http://localhost:8086}") String ticketUrl,
                       @Value("${notification.retry-delay:PT1M}") Duration retryDelay) {
        this.jdbc = jdbc;
        this.transaction = transaction;
        this.mail = mail;
        this.bookings = http.clone().baseUrl(bookingUrl).build();
        this.customers = http.clone().baseUrl(customerUrl).build();
        this.events = http.clone().baseUrl(eventUrl).build();
        this.ticketUrl = ticketUrl;
        this.retryDelay = retryDelay;
    }

    @Scheduled(fixedDelayString = "${notification.poll-delay:PT5S}")
    public void sendDue() {
        var ids = jdbc.queryForList("""
                SELECT id FROM notification_jobs
                WHERE status = 'PENDING' AND next_attempt_at <= UTC_TIMESTAMP(6)
                ORDER BY next_attempt_at, id LIMIT 25
                """, Long.class);
        for (Long id : ids) {
            try {
                transaction.executeWithoutResult(status -> send(id));
            } catch (org.springframework.mail.MailException | org.springframework.web.client.RestClientException failure) {
                jdbc.update("""
                        UPDATE notification_jobs SET attempts = attempts + 1,
                        next_attempt_at = ?
                        WHERE id = ? AND status = 'PENDING'
                        """, Timestamp.from(Instant.now().plus(retryDelay)), id);
                LOG.warn("Notification {} remains pending ({})", id, failure.getClass().getSimpleName());
            }
        }
    }

    private void send(long id) {
        var jobs = jdbc.query("""
                SELECT booking_id, kind FROM notification_jobs
                WHERE id = ? AND status = 'PENDING' AND next_attempt_at <= UTC_TIMESTAMP(6)
                FOR UPDATE
                """, (row, index) -> new Job(row.getLong(1), row.getString(2)), id);
        if (jobs.isEmpty()) {
            return;
        }
        Job job = jobs.getFirst();
        var booking = bookings.get().uri("/api/v1/bookings/{id}", job.bookingId())
                .retrieve().body(Booking.class);
        if ("BookingConfirmed".equals(job.kind()) && "CONFIRMED".equals(booking.status())) {
            scheduleReminder(job.bookingId(), booking.lines().getFirst().eventId());
        }
        if ("EventReminder".equals(job.kind()) && (!"CONFIRMED".equals(booking.status())
                || eventStart(booking.lines().getFirst().eventId()).filter(start -> start.isAfter(Instant.now())).isEmpty())) {
            updateStatus(id, "SKIPPED");
            return;
        }
        var preferences = customers.get().uri("/api/v1/customers/{id}/preferences", booking.customerId())
                .retrieve().body(Preferences.class);
        if (!preferences.emailNotifications()) {
            updateStatus(id, "SKIPPED");
            return;
        }
        var customer = customers.get().uri("/api/v1/customers/{id}", booking.customerId())
                .retrieve().body(Customer.class);
        String subject = switch (job.kind()) {
            case "BookingCancelled" -> "Réservation annulée";
            case "BookingConfirmed" -> "Réservation confirmée";
            case "PaymentSucceeded" -> "Paiement reçu";
            case "PaymentFailed" -> "Paiement refusé";
            case "TicketIssued" -> "Billets disponibles";
            case "EventReminder" -> "Rappel de votre événement";
            default -> throw new IllegalStateException("Unsupported notification kind: " + job.kind());
        };
        String text = "Réservation TicketFlow " + job.bookingId();
        if ("TicketIssued".equals(job.kind())) {
            text += "\n" + ticketUrl + "/api/v1/tickets/booking/" + job.bookingId();
        }
        sendEmail(id, customer.email(), subject, text);
        updateStatus(id, "SENT");
    }

    private void sendEmail(long id, String recipient, String subject, String text) {
        try {
            var message = mail.createMimeMessage();
            var helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom("notifications@ticketflow.test");
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(text);
            message.setHeader("Message-ID", "<ticketflow-notification-" + id + "@ticketflow.test>");
            mail.send(message);
        } catch (MessagingException exception) {
            throw new MailPreparationException(exception);
        }
    }

    private void scheduleReminder(long bookingId, long eventId) {
        eventStart(eventId).filter(start -> start.isAfter(Instant.now())).ifPresent(start -> {
            jdbc.update("""
                    INSERT INTO notification_jobs (booking_id, kind, next_attempt_at)
                    VALUES (?, 'EventReminder', ?) ON DUPLICATE KEY UPDATE id = id
                    """, bookingId, Timestamp.from(start.minusSeconds(86_400)));
        });
    }

    private Optional<Instant> eventStart(long eventId) {
        try {
            var event = events.get().uri("/api/v1/events/{id}", eventId).retrieve().body(Event.class);
            return Optional.ofNullable(event).map(Event::startDateTime);
        } catch (HttpClientErrorException.NotFound unavailable) {
            return Optional.empty();
        }
    }

    private void updateStatus(long id, String status) {
        jdbc.update("UPDATE notification_jobs SET status = ?, attempts = attempts + 1 WHERE id = ?", status, id);
    }

    record Job(long bookingId, String kind) {}
    record Booking(long customerId, String status, List<Line> lines) {}
    record Line(long eventId) {}
    record Event(Instant startDateTime) {}
    record Preferences(boolean emailNotifications) {}
    record Customer(String email) {}
}
