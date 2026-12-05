package com.ticketflow.paymentservice.service;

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
@ConditionalOnProperty(name = "ticketflow.payment.events.enabled", havingValue = "true")
class PaymentOutcomePublisher {
    private static final Logger LOG = LoggerFactory.getLogger(PaymentOutcomePublisher.class);
    private final JdbcTemplate jdbc;
    private final KafkaTemplate<String, String> kafka;

    PaymentOutcomePublisher(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    @Scheduled(fixedDelayString = "PT2S")
    public void publish() {
        var outcomes = jdbc.query("""
                SELECT id, booking_id, status FROM payments WHERE outcome_event_pending = TRUE
                ORDER BY id LIMIT 50
                """, (row, index) -> new Outcome(row.getLong(1), row.getLong(2), row.getString(3)));
        for (Outcome outcome : outcomes) {
            try {
                String type = "FAILED".equals(outcome.status()) ? "PaymentFailed" : "PaymentSucceeded";
                kafka.send("ticketflow.payment.v1", Long.toString(outcome.bookingId()), """
                        {"eventId":"payment-%d","bookingId":%d,"type":"%s"}
                        """.formatted(outcome.id(), outcome.bookingId(), type)).get(5, TimeUnit.SECONDS);
                jdbc.update("UPDATE payments SET outcome_event_pending = FALSE WHERE id = ?", outcome.id());
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException | KafkaException exception) {
                LOG.warn("Payment event {} remains pending", outcome.id(), exception);
                return;
            }
        }
    }

    record Outcome(long id, long bookingId, String status) {}
}
