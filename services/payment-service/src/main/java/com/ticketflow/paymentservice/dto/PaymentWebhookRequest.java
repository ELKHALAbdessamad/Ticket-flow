package com.ticketflow.paymentservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record PaymentWebhookRequest(
        
        @NotBlank(message = "Payment reference is required")
        String paymentReference,
        
        @NotBlank(message = "Event type is required")
        String eventType,
        
        @NotBlank(message = "Transaction ID is required")
        String transactionId,
        
        @NotNull(message = "Success status is required")
        Boolean success,
        
        String errorCode,
        
        String errorMessage
) {
}
