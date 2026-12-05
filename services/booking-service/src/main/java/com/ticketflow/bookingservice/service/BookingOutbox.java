package com.ticketflow.bookingservice.service;

import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "ticketflow.booking.events.enabled", havingValue = "true")
public class BookingOutbox {
    private static final Logger LOG = LoggerFactory.getLogger(BookingOutbox.class);
    private final JdbcTemplate jdbc;
    private final KafkaTemplate<String, String> kafka;

    public BookingOutbox(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    void record(long bookingId, String type) {
        jdbc.update("INSERT INTO booking_outbox (booking_id, event_type) VALUES (?, ?)", bookingId, type);
    }

    @Scheduled(fixedDelayString = "${ticketflow.booking.events.poll-delay:PT2S}")
    public void publishPending() {
        var events = jdbc.query("SELECT id, booking_id, event_type FROM booking_outbox ORDER BY id LIMIT 50",
                (rs, row) -> new Event(rs.getLong(1), rs.getLong(2), rs.getString(3)));
        for (Event event : events) {
            try {
                String payload = """
                        {"eventId":"booking-%d","bookingId":%d,"type":"%s"}
                        """.formatted(event.id(), event.bookingId(), event.type());
                kafka.send("ticketflow.booking.v1", Long.toString(event.bookingId()), payload)
                        .get(5, TimeUnit.SECONDS);
                jdbc.update("DELETE FROM booking_outbox WHERE id = ?", event.id());
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException | org.apache.kafka.common.KafkaException exception) {
                LOG.warn("Booking event {} remains pending after Kafka publication failed", event.id(), exception);
                return;
            }
        }
    }

    private record Event(long id, long bookingId, String type) {}
}
