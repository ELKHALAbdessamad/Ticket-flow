package com.ticketflow.paymentservice.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record BookingResponse(
        Long id,
        Long eventId,
        Long customerId,
        String status,
        BigDecimal totalAmount,
        String currency,
        Instant expiresAt
) {
}
