package com.ticketflow.mcpserver.model;

import java.time.LocalDateTime;

public record PublicEventDto(
    String id,
    String title,
    String description,
    LocalDateTime startDateTime,
    LocalDateTime endDateTime,
    String location,
    int totalCapacity,
    int availableCapacity,
    String organizerId
) {}
