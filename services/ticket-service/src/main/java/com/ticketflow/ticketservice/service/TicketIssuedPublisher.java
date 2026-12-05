package com.ticketflow.ticketservice.service;

import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.apache.kafka.common.KafkaException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "ticketflow.ticket.events.enabled", havingValue = "true")
class TicketIssuedPublisher {
    private static final Logger LOG = LoggerFactory.getLogger(TicketIssuedPublisher.class);
    private final JdbcTemplate jdbc;
    private final KafkaTemplate<String, String> kafka;

    TicketIssuedPublisher(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    @Scheduled(fixedDelayString = "PT2S")
    public void publish() {
        var bookings = jdbc.query("""
                SELECT booking_id, event_type FROM processed_booking_events
                WHERE ticket_event_pending = TRUE ORDER BY booking_id LIMIT 50
                """, (row, index) -> new Event(row.getLong(1), row.getString(2)));
        for (Event event : bookings) {
            long bookingId = event.bookingId();
            String type = "BookingConfirmed".equals(event.type()) ? "TicketIssued" : event.type();
            try {
                kafka.send("ticketflow.ticket.v1", Long.toString(bookingId), """
                        {"eventId":"ticket-%d-%s","bookingId":%d,"type":"%s"}
                        """.formatted(bookingId, type, bookingId, type)).get(5, TimeUnit.SECONDS);
                jdbc.update("""
                        UPDATE processed_booking_events SET ticket_event_pending = FALSE
                        WHERE booking_id = ? AND event_type = ?
                        """, bookingId, event.type());
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException | KafkaException exception) {
                LOG.warn("Ticket event remains pending for booking {}", bookingId, exception);
                return;
            }
        }
    }
    private record Event(long bookingId, String type) {}
}
