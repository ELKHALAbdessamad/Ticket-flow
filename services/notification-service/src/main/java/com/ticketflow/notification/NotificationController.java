package com.ticketflow.notification;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@RestController
@RequestMapping("/api/v1/notifications")
class NotificationController {

    private final JdbcTemplate jdbc;
    private final RestClient bookings;

    NotificationController(JdbcTemplate jdbc,
                           RestClient.Builder http,
                           @Value("${BOOKING_SERVICE_URL:http://localhost:8083}") String bookingUrl) {
        this.jdbc = jdbc;
        this.bookings = http.clone().baseUrl(bookingUrl).build();
    }

    @GetMapping("/me")
    public List<NotificationItem> myNotifications(@AuthenticationPrincipal Jwt principal) {
        if (principal == null) {
            return List.of();
        }
        BookingPage page;
        try {
            page = bookings.get()
                    .uri("/api/v1/bookings/customer/me?page=0&size=40")
                    .headers(headers -> headers.setBearerAuth(principal.getTokenValue()))
                    .retrieve()
                    .body(BookingPage.class);
        } catch (RestClientException unavailable) {
            return List.of();
        }
        if (page == null || page.content() == null || page.content().isEmpty()) {
            return List.of();
        }

        Map<Long, BookingSummary> byId = new LinkedHashMap<>();
        for (BookingSummary booking : page.content()) {
            if (booking != null && booking.id() != null) {
                byId.put(booking.id(), booking);
            }
        }
        if (byId.isEmpty()) {
            return List.of();
        }

        List<Long> ids = new ArrayList<>(byId.keySet());
        String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
        String sql = """
                SELECT id, booking_id, kind, status, next_attempt_at
                FROM notification_jobs
                WHERE booking_id IN (%s)
                ORDER BY id DESC
                LIMIT 30
                """.formatted(placeholders);

        List<NotificationRow> rows = jdbc.query(sql, (rs, idx) -> {
            Timestamp ts = rs.getTimestamp("next_attempt_at");
            return new NotificationRow(
                    rs.getLong("id"),
                    rs.getLong("booking_id"),
                    rs.getString("kind"),
                    rs.getString("status"),
                    ts != null ? ts.toInstant() : Instant.now());
        }, ids.toArray());

        return rows.stream()
                .map(row -> toItem(row, byId.get(row.bookingId())))
                .collect(Collectors.toList());
    }

    private static NotificationItem toItem(NotificationRow row, BookingSummary booking) {
        String ref = (booking != null && booking.bookingReference() != null && !booking.bookingReference().isBlank())
                ? booking.bookingReference()
                : "#" + row.bookingId();
        return switch (row.kind()) {
            case "TicketIssued" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Billets disponibles",
                    "Vos billets pour la réservation " + ref + " sont prêts à télécharger en PDF.",
                    row.status(), row.timestamp(),
                    "/billets?reservation=" + row.bookingId(),
                    "Voir mes billets");
            case "BookingConfirmed" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Réservation confirmée",
                    "La réservation " + ref + " est confirmée.",
                    row.status(), row.timestamp(),
                    "/reservations",
                    "Voir ma réservation");
            case "PaymentSucceeded" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Paiement accepté",
                    "Le paiement de la réservation " + ref + " a bien été validé.",
                    row.status(), row.timestamp(),
                    "/billets?reservation=" + row.bookingId(),
                    "Ouvrir mes billets");
            case "PaymentFailed" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Paiement refusé",
                    "Le paiement pour la réservation " + ref + " n’a pas abouti.",
                    row.status(), row.timestamp(),
                    "/reservations",
                    "Vérifier ma réservation");
            case "BookingCancelled" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Réservation annulée",
                    "La réservation " + ref + " a été annulée.",
                    row.status(), row.timestamp(),
                    "/reservations",
                    "Historique des réservations");
            case "EventReminder" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Rappel J-1",
                    "Votre événement approche pour la réservation " + ref + ". Pensez à préparer votre billet.",
                    row.status(), row.timestamp(),
                    "/billets?reservation=" + row.bookingId(),
                    "Préparer mon billet");
            case "EventReminder2H" -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Rappel H-2",
                    "Votre événement commence dans moins de 2 h pour la réservation " + ref + ".",
                    row.status(), row.timestamp(),
                    "/billets?reservation=" + row.bookingId(),
                    "Ouvrir mon billet");
            default -> new NotificationItem(
                    row.id(), row.bookingId(), row.kind(),
                    "Mise à jour TicketFlow",
                    "Nouvelle mise à jour concernant la réservation " + ref + ".",
                    row.status(), row.timestamp(),
                    "/reservations",
                    "Ouvrir");
        };
    }

    record NotificationRow(long id, long bookingId, String kind, String status, Instant timestamp) {}
    record BookingPage(List<BookingSummary> content) {}
    record BookingSummary(Long id, String bookingReference, String status) {}
    public record NotificationItem(
            long id,
            long bookingId,
            String kind,
            String title,
            String message,
            String status,
            Instant timestamp,
            String actionUrl,
            String actionLabel) {}
}
