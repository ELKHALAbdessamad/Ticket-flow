package com.ticketflow.notification;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import jakarta.mail.MessagingException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

@Component
class NotificationSender {
    private static final Logger LOG = LoggerFactory.getLogger(NotificationSender.class);
    private static final DateTimeFormatter EVENT_DATE_FORMAT =
            DateTimeFormatter.ofPattern("EEEE d MMMM yyyy 'à' HH:mm", Locale.FRENCH)
                    .withZone(ZoneId.of("Europe/Paris"));

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final JavaMailSender mail;
    private final RestClient bookings;
    private final RestClient customers;
    private final RestClient events;
    private final String frontendUrl;
    private final String mailFrom;
    private final Duration retryDelay;

    NotificationSender(JdbcTemplate jdbc, TransactionTemplate transaction, JavaMailSender mail,
                       RestClient.Builder http,
                       @Value("${BOOKING_SERVICE_URL:http://localhost:8083}") String bookingUrl,
                       @Value("${CUSTOMER_SERVICE_URL:http://localhost:8084}") String customerUrl,
                       @Value("${EVENT_SERVICE_URL:http://localhost:8082}") String eventUrl,
                       @Value("${FRONTEND_PUBLIC_URL:http://127.0.0.1:4200}") String frontendUrl,
                       @Value("${NOTIFICATION_FROM:notifications@ticketflow.test}") String mailFrom,
                       @Value("${notification.retry-delay:PT1M}") Duration retryDelay) {
        this.jdbc = jdbc;
        this.transaction = transaction;
        this.mail = mail;
        this.bookings = http.clone().baseUrl(bookingUrl).build();
        this.customers = http.clone().baseUrl(customerUrl).build();
        this.events = http.clone().baseUrl(eventUrl).build();
        this.frontendUrl = frontendUrl.endsWith("/")
                ? frontendUrl.substring(0, frontendUrl.length() - 1)
                : frontendUrl;
        this.mailFrom = mailFrom;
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
        Long eventId = (booking.lines() != null && !booking.lines().isEmpty())
                ? booking.lines().getFirst().eventId()
                : null;
        Optional<Event> eventOpt = eventId != null ? fetchEvent(eventId) : Optional.empty();
        if ("BookingConfirmed".equals(job.kind()) && "CONFIRMED".equals(booking.status()) && eventId != null) {
            scheduleReminders(job.bookingId(), eventOpt);
        }
        if (("EventReminder".equals(job.kind()) || "EventReminder2H".equals(job.kind()))
                && (!"CONFIRMED".equals(booking.status())
                || eventOpt.map(Event::startDateTime).filter(start -> start.isAfter(Instant.now())).isEmpty())) {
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

        EmailCopy copy = buildEmailCopy(job, booking, eventOpt.orElse(null));
        sendEmail(id, customer.email(), copy.subject(), copy.plainText(), copy.html());
        updateStatus(id, "SENT");
    }

    private EmailCopy buildEmailCopy(Job job, Booking booking, Event event) {
        String ref = (booking.bookingReference() != null && !booking.bookingReference().isBlank())
                ? booking.bookingReference()
                : "#" + job.bookingId();
        String eventTitle = (event != null && event.title() != null && !event.title().isBlank())
                ? event.title()
                : "Votre événement TicketFlow";
        String eventDate = (event != null && event.startDateTime() != null)
                ? EVENT_DATE_FORMAT.format(event.startDateTime())
                : null;
        String venueName = (event != null && event.venue() != null && event.venue().name() != null)
                ? event.venue().name() + (event.venue().city() != null ? ", " + event.venue().city() : "")
                : null;
        String amountText = booking.totalAmount() != null
                ? booking.totalAmount().toPlainString() + " " + (booking.currency() != null ? booking.currency() : "EUR")
                : null;

        String subject;
        String heading;
        String intro;
        String ctaLabel;
        String ctaUrl;
        switch (job.kind()) {
            case "TicketIssued" -> {
                subject = "Vos billets sont prêts — " + eventTitle;
                heading = "Vos billets sont disponibles";
                intro = "Votre billet individuel ou pass de groupe a été émis. Téléchargez la version PDF verticale imprimable avant votre arrivée.";
                ctaLabel = "Ouvrir mes billets";
                ctaUrl = frontendUrl + "/billets?reservation=" + job.bookingId();
            }
            case "BookingConfirmed" -> {
                subject = "Réservation confirmée — " + eventTitle;
                heading = "Votre réservation est confirmée";
                intro = "Merci pour votre commande sur TicketFlow. Vos places sont désormais réservées.";
                ctaLabel = "Voir ma réservation";
                ctaUrl = frontendUrl + "/reservations";
            }
            case "PaymentSucceeded" -> {
                subject = "Paiement reçu — " + ref;
                heading = "Paiement accepté";
                intro = "Nous avons bien enregistré votre paiement. Vos billets sont en cours de mise à disposition.";
                ctaLabel = "Accéder à mes billets";
                ctaUrl = frontendUrl + "/billets?reservation=" + job.bookingId();
            }
            case "PaymentFailed" -> {
                subject = "Paiement refusé — " + ref;
                heading = "Le paiement n’a pas abouti";
                intro = "Votre transaction n’a pas pu être finalisée. Consultez votre réservation pour réessayer si nécessaire.";
                ctaLabel = "Vérifier ma réservation";
                ctaUrl = frontendUrl + "/reservations";
            }
            case "BookingCancelled" -> {
                subject = "Réservation annulée — " + ref;
                heading = "Votre réservation a été annulée";
                intro = "La réservation " + ref + " est désormais annulée et les billets associés ne sont plus valides.";
                ctaLabel = "Consulter l’historique";
                ctaUrl = frontendUrl + "/reservations";
            }
            case "EventReminder" -> {
                subject = "Rappel J-1 : " + eventTitle;
                heading = "Votre événement a lieu demain";
                intro = "Nous avons hâte de vous accueillir. Pensez à garder votre QR code TicketFlow prêt à l’entrée.";
                ctaLabel = "Préparer mon billet";
                ctaUrl = frontendUrl + "/billets?reservation=" + job.bookingId();
            }
            case "EventReminder2H" -> {
                subject = "Rappel H-2 : " + eventTitle;
                heading = "Les portes ouvrent bientôt";
                intro = "Votre événement commence dans moins de deux heures. Ayez votre billet PDF ou QR code à portée de main.";
                ctaLabel = "Ouvrir mon billet";
                ctaUrl = frontendUrl + "/billets?reservation=" + job.bookingId();
            }
            default -> throw new IllegalStateException("Unsupported notification kind: " + job.kind());
        }

        StringBuilder plain = new StringBuilder();
        plain.append(heading).append("\n\n")
                .append(intro).append("\n\n")
                .append("Événement : ").append(eventTitle).append("\n")
                .append("Référence : ").append(ref).append("\n");
        if (eventDate != null) plain.append("Date : ").append(eventDate).append("\n");
        if (venueName != null) plain.append("Lieu : ").append(venueName).append("\n");
        if (amountText != null) plain.append("Montant : ").append(amountText).append("\n");
        plain.append("\n").append(ctaLabel).append(" : ").append(ctaUrl);

        StringBuilder detailsRows = new StringBuilder();
        detailsRows.append(detailRow("Événement", eventTitle));
        detailsRows.append(detailRow("Référence", ref));
        if (eventDate != null) detailsRows.append(detailRow("Date", eventDate));
        if (venueName != null) detailsRows.append(detailRow("Lieu", venueName));
        if (amountText != null) detailsRows.append(detailRow("Montant", amountText));

        String html = """
                <!DOCTYPE html>
                <html lang="fr">
                <head><meta charset="UTF-8"><title>%s</title></head>
                <body style="margin:0;padding:24px;background:#f9f7f8;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c161d;">
                  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5dde2;border-radius:10px;overflow:hidden;">
                    <div style="background:#1b1120;color:#ffffff;padding:20px 26px;">
                      <span style="display:inline-block;padding:4px 8px;border-radius:4px;background:#861b5a;color:#ffffff;font-weight:700;font-size:12px;letter-spacing:0.06em;">TF</span>
                      <span style="margin-left:8px;font-weight:700;font-size:17px;vertical-align:middle;">TicketFlow</span>
                    </div>
                    <div style="padding:28px 26px;">
                      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#1b1120;">%s</h1>
                      <p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#5f5361;">%s</p>
                      <table role="presentation" style="width:100%%;border-collapse:collapse;border:1px solid #ece5ea;border-radius:8px;background:#f9f7f8;margin-bottom:24px;">
                        %s
                      </table>
                      <a href="%s" style="display:inline-block;padding:12px 22px;background:#861b5a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:6px;">%s</a>
                    </div>
                    <div style="padding:16px 26px;background:#f9f7f8;border-top:1px solid #ece5ea;font-size:12px;color:#5f5361;">
                      Message envoyé automatiquement par TicketFlow · Billetterie locale de démonstration.
                    </div>
                  </div>
                </body>
                </html>
                """.formatted(
                escapeHtml(subject),
                escapeHtml(heading),
                escapeHtml(intro),
                detailsRows,
                escapeHtml(ctaUrl),
                escapeHtml(ctaLabel));

        return new EmailCopy(subject, plain.toString(), html);
    }

    private static String detailRow(String label, String value) {
        return """
                <tr>
                  <td style="padding:9px 14px;font-size:13px;color:#5f5361;border-bottom:1px solid #ece5ea;width:110px;">%s</td>
                  <td style="padding:9px 14px;font-size:13px;font-weight:600;color:#1b1120;border-bottom:1px solid #ece5ea;">%s</td>
                </tr>
                """.formatted(escapeHtml(label), escapeHtml(value));
    }

    private static String escapeHtml(String raw) {
        if (raw == null) return "";
        return raw.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private void sendEmail(long id, String recipient, String subject, String plainText, String html) {
        try {
            var message = mail.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(mailFrom);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(plainText, html);
            message.setHeader("Message-ID", "<ticketflow-notification-" + id + "@ticketflow.test>");
            mail.send(message);
        } catch (MessagingException exception) {
            throw new MailPreparationException(exception);
        }
    }

    private void scheduleReminders(long bookingId, Optional<Event> eventOpt) {
        Instant now = Instant.now();
        eventOpt.map(Event::startDateTime).filter(start -> start.isAfter(now)).ifPresent(start -> {
            Instant dayBefore = start.minusSeconds(86_400);
            if (dayBefore.isAfter(now)) {
                jdbc.update("""
                        INSERT INTO notification_jobs (booking_id, kind, next_attempt_at)
                        VALUES (?, 'EventReminder', ?) ON DUPLICATE KEY UPDATE id = id
                        """, bookingId, Timestamp.from(dayBefore));
            }
            Instant twoHoursBefore = start.minusSeconds(7_200);
            if (twoHoursBefore.isAfter(now)) {
                jdbc.update("""
                        INSERT INTO notification_jobs (booking_id, kind, next_attempt_at)
                        VALUES (?, 'EventReminder2H', ?) ON DUPLICATE KEY UPDATE id = id
                        """, bookingId, Timestamp.from(twoHoursBefore));
            }
        });
    }

    private Optional<Event> fetchEvent(long eventId) {
        try {
            return Optional.ofNullable(events.get().uri("/api/v1/events/{id}", eventId).retrieve().body(Event.class));
        } catch (org.springframework.web.client.RestClientException unavailable) {
            return Optional.empty();
        }
    }

    private void updateStatus(long id, String status) {
        jdbc.update("UPDATE notification_jobs SET status = ?, attempts = attempts + 1 WHERE id = ?", status, id);
    }

    record EmailCopy(String subject, String plainText, String html) {}
    record Job(long bookingId, String kind) {}
    record Booking(long customerId, String bookingReference, String status, BigDecimal totalAmount, String currency, List<Line> lines) {}
    record Line(long eventId) {}
    record Event(String title, Instant startDateTime, Venue venue) {}
    record Venue(String name, String city) {}
    record Preferences(boolean emailNotifications) {}
    record Customer(String email) {}
}
