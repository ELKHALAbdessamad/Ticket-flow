package com.ticketflow.notification;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
class NotificationInbox {
    private final JdbcTemplate jdbc;
    private final JsonMapper json;

    NotificationInbox(JdbcTemplate jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @KafkaListener(topics = {"ticketflow.booking.v1", "ticketflow.payment.v1", "ticketflow.ticket.v1"},
            groupId = "ticketflow-notifications")
    public void receive(String payload) {
        Event event = json.readValue(payload, Event.class);
        switch (event.type()) {
            case "BookingCancelled", "BookingConfirmed", "PaymentSucceeded", "PaymentFailed", "TicketIssued" ->
                enqueue(event.bookingId(), event.type());
            default -> { }
        }
    }

    private void enqueue(long bookingId, String kind) {
        jdbc.update("""
                INSERT INTO notification_jobs (booking_id, kind) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE id = id
                """, bookingId, kind);
    }

    record Event(long bookingId, String type) {}
}
