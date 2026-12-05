package com.ticketflow.paymentservice.service;

import com.ticketflow.paymentservice.client.BookingServiceClient;
import com.ticketflow.paymentservice.entities.Payment;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import feign.FeignException;
import java.time.Instant;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class BookingConfirmationWorker {
    private static final Logger LOG = LoggerFactory.getLogger(BookingConfirmationWorker.class);
    private static final Set<String> TERMINAL = Set.of("EXPIRED", "CANCELLED", "PAYMENT_FAILED");

    private final PaymentRepository payments;
    private final BookingServiceClient bookings;
    private final TransactionTemplate transactions;

    public BookingConfirmationWorker(PaymentRepository payments, BookingServiceClient bookings,
                                     TransactionTemplate transactions) {
        this.payments = payments;
        this.bookings = bookings;
        this.transactions = transactions;
    }

    @Scheduled(fixedDelayString = "${payment.confirmation.retry-delay:PT5S}",
            initialDelayString = "${payment.confirmation.retry-delay:PT5S}")
    public void deliverPendingConfirmations() {
        for (Long id : payments.findPendingConfirmations(PageRequest.of(0, 100))) {
            try {
                transactions.executeWithoutResult(transaction -> payments.findLockedById(id)
                        .filter(Payment::isConfirmationPending).ifPresent(this::confirm));
            } catch (FeignException exception) {
                LOG.warn("Booking confirmation for payment {} remains pending (HTTP {})", id, exception.status());
            }
        }
    }

    private void confirm(Payment payment) {
        try {
            bookings.confirmBooking(payment.getBookingId());
        } catch (FeignException.Conflict conflict) {
            String status = bookings.getBooking(payment.getBookingId()).status();
            if (TERMINAL.contains(status)) {
                // The gateway is simulated. Recording REFUNDED is the compensation.
                payment.markRefunded(Instant.now());
            } else if (!"CONFIRMED".equals(status)) {
                throw conflict;
            }
        }
        payment.completeConfirmation();
    }
}
