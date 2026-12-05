package com.ticketflow.ticketservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record TicketRequest(
    @NotNull(message = "Booking ID is required")
    Long bookingId,
    
    @NotNull(message = "Customer ID is required")
    Long customerId,
    
    @NotNull(message = "Event ID is required")
    Long eventId,
    
    @NotBlank(message = "Event title is required")
    String eventTitle,
    
    @NotBlank(message = "Customer name is required")
    String customerName,
    
    @NotBlank(message = "Customer email is required")
    String customerEmail,
    
    @NotBlank(message = "Ticket tier name is required")
    String ticketTierName,
    
    @NotBlank(message = "Idempotency key is required")
    String idempotencyKey
) {}
