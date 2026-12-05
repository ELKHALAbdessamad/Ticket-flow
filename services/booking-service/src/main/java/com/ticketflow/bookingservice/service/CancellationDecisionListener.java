package com.ticketflow.bookingservice.service;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
@ConditionalOnProperty(name = "ticketflow.booking.events.enabled", havingValue = "true")
class CancellationDecisionListener {
    private final BookingLifecycleService bookings;
    private final JsonMapper json;

    CancellationDecisionListener(BookingLifecycleService bookings, JsonMapper json) {
        this.bookings = bookings;
        this.json = json;
    }

    @org.springframework.context.annotation.Bean
    org.springframework.kafka.listener.DefaultErrorHandler cancellationErrorHandler() {
        return new org.springframework.kafka.listener.DefaultErrorHandler(
                new org.springframework.util.backoff.FixedBackOff(2_000,
                        org.springframework.util.backoff.FixedBackOff.UNLIMITED_ATTEMPTS));
    }

    @KafkaListener(topics = "ticketflow.ticket.v1", groupId = "ticketflow-cancellation",
            properties = "auto.offset.reset=earliest")
    public void handle(String payload) {
        Decision decision = json.readValue(payload, Decision.class);
        switch (decision.type()) {
            case "TicketCancellationAccepted" -> bookings.resolveConfirmedCancellation(decision.bookingId(), true);
            case "TicketCancellationRejected" -> bookings.resolveConfirmedCancellation(decision.bookingId(), false);
            default -> { }
        }
    }

    record Decision(long bookingId, String type) {}
}
