package com.ticketflow.paymentservice.dto;

import com.ticketflow.paymentservice.entities.Payment;
import com.ticketflow.paymentservice.entities.PaymentMethod;
import com.ticketflow.paymentservice.entities.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(
        Long id,
        String paymentReference,
        Long bookingId,
        Long customerId,
        BigDecimal amount,
        String currency,
        PaymentStatus status,
        PaymentMethod method,
        String transactionId,
        Instant createdAt,
        Instant updatedAt,
        Instant completedAt
) {
    public static PaymentResponse from(Payment payment) {
        return new PaymentResponse(
                payment.getId(),
                payment.getPaymentReference(),
                payment.getBookingId(),
                payment.getCustomerId(),
                payment.getAmount(),
                payment.getCurrency(),
                payment.getStatus(),
                payment.getMethod(),
                payment.getTransactionId(),
                payment.getCreatedAt(),
                payment.getUpdatedAt(),
                payment.getCompletedAt()
        );
    }
}
