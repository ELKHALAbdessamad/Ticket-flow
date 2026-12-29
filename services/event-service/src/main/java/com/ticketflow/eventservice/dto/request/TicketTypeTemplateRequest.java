package com.ticketflow.eventservice.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record TicketTypeTemplateRequest(
        @NotBlank(message = "Name is required")
        String name,
        
        String description,
        
        @NotNull
        @Min(value = 1, message = "Price percentage must be at least 1")
        Integer basePricePercentage) {
}
