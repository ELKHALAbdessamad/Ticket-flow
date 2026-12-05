package com.ticketflow.paymentservice.service;

import com.ticketflow.paymentservice.entities.PaymentStatus;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import java.time.Instant;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

@Component
@ConditionalOnProperty(name = "ticketflow.payment.events.enabled", havingValue = "true")
class BookingCancellationRefundListener {
    private final PaymentRepository payments;
    private final JsonMapper json;
    private final TransactionTemplate transactions;

    BookingCancellationRefundListener(PaymentRepository payments, JsonMapper json, TransactionTemplate transactions) {
        this.payments = payments;
        this.json = json;
        this.transactions = transactions;
    }

    @org.springframework.context.annotation.Bean
    org.springframework.kafka.listener.DefaultErrorHandler cancellationErrorHandler() {
        var handler = new org.springframework.kafka.listener.DefaultErrorHandler(
                new org.springframework.util.backoff.FixedBackOff(2_000,
                        org.springframework.util.backoff.FixedBackOff.UNLIMITED_ATTEMPTS));
        handler.setRetryListeners((record, failure, attempt) -> {
            if (attempt == 1) {
                org.slf4j.LoggerFactory.getLogger(BookingCancellationRefundListener.class)
                        .warn("Refund event at offset {} will be retried", record.offset(), failure);
            }
        });
        return handler;
    }

    @KafkaListener(topics = "ticketflow.booking.v1", groupId = "ticketflow-payment-refunds",
            properties = "auto.offset.reset=earliest")
    public void handle(String payload) {
        Event event = json.readValue(payload, Event.class);
        if ("BookingCancelled".equals(event.type())) {
            transactions.executeWithoutResult(ignored -> {
                Instant now = Instant.now();
                for (var payment : payments.findLockedByBookingIdAndStatus(event.bookingId(), PaymentStatus.SUCCESS)) {
                    payment.markRefunded(now);
                    payment.completeConfirmation();
                }
            });
        }
    }

    record Event(long bookingId, String type) {}
}
