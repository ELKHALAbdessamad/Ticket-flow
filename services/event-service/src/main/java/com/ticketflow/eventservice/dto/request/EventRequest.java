package com.ticketflow.eventservice.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public record EventRequest(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 2000) String description,
        @NotNull Instant startDateTime,
        @NotNull Instant endDateTime,
        @Size(max = 2048) String imageUrl,
        @NotNull @Positive Long venueId,
        @NotNull @Positive Long categoryId,
        @Positive int capacity,
        @Size(min = 1, max = 100) List<@NotNull @Valid TierChange> ticketTiers) {
    public EventRequest(String title, String description, Instant startDateTime, Instant endDateTime,
                        String imageUrl, Long venueId, Long categoryId, int capacity) {
        this(title, description, startDateTime, endDateTime, imageUrl, venueId, categoryId, capacity, null);
    }

    public record TierChange(@Positive Long id, @NotNull @Valid TicketTierRequest details) { }
}
