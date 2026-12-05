package com.ticketflow.paymentservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record PaymentCardDetails(
        
        @NotBlank(message = "Card number is required")
        @Pattern(regexp = "^[0-9]{13,19}$", message = "Invalid card number")
        String cardNumber,
        
        @NotBlank(message = "Card holder name is required")
        String cardHolderName,
        
        @NotBlank(message = "Expiry month is required")
        @Pattern(regexp = "^(0[1-9]|1[0-2])$", message = "Invalid expiry month (01-12)")
        String expiryMonth,
        
        @NotBlank(message = "Expiry year is required")
        @Pattern(regexp = "^[0-9]{2}$", message = "Invalid expiry year (YY)")
        String expiryYear,
        
        @NotBlank(message = "CVV is required")
        @Pattern(regexp = "^[0-9]{3,4}$", message = "Invalid CVV")
        String cvv
) {
}
