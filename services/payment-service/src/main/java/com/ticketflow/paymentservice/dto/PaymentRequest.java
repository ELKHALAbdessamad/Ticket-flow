package com.ticketflow.paymentservice.dto;

import com.ticketflow.paymentservice.entities.PaymentMethod;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record PaymentRequest(
        
        @NotNull(message = "Booking ID is required")
        Long bookingId,
        
        @NotNull(message = "Customer ID is required")
        Long customerId,
        
        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than 0")
        @Digits(integer = 10, fraction = 2, message = "Invalid amount format")
        BigDecimal amount,
        
        @NotBlank(message = "Currency is required")
        @Size(min = 3, max = 3, message = "Currency must be 3 characters (ISO 4217)")
        @Pattern(regexp = "^[A-Z]{3}$", message = "Currency must be uppercase letters")
        String currency,
        
        @NotNull(message = "Payment method is required")
        PaymentMethod method,
        
        @NotBlank(message = "Idempotency key is required")
        @Size(min = 1, max = 36, message = "Idempotency key must be between 1 and 36 characters")
        String idempotencyKey,
        
        PaymentCardDetails cardDetails
) {
}
