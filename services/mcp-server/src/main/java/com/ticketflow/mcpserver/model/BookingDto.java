package com.ticketflow.mcpserver.model;

import java.time.LocalDateTime;

public record BookingDto(
    String id,
    String bookingReference,
    String eventId,
    String eventTitle,
    String status,
    LocalDateTime createdAt,
    LocalDateTime updatedAt,
    int quantity,
    String tierName,
    double totalPrice
) {}
