package com.ticketflow.eventservice.dto.response;

import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.EventStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record EventResponse(Long id, String title, String description, Instant startDateTime,
                            Instant startsAt, Instant endDateTime, String imageUrl, BigDecimal price,
                            EventStatus status,
                            VenueResponse venue, CategoryResponse category,
                            List<TicketTierResponse> ticketTiers, int capacity,
                            Instant createdAt, Instant updatedAt) {
    public static EventResponse from(Event event) {
        return new EventResponse(event.getId(), event.getTitle(), event.getDescription(),
                event.getStartDateTime(), event.getStartDateTime(), event.getEndDateTime(), event.getImageUrl(),
                event.getTicketTiers().stream().map(tier -> tier.getPrice()).min(BigDecimal::compareTo).orElse(null),
                event.getStatus(),
                VenueResponse.from(event.getVenue()), CategoryResponse.from(event.getCategory()),
                event.getTicketTiers().stream().map(TicketTierResponse::from).toList(),
                event.getCapacity(), event.getCreatedAt(), event.getUpdatedAt());
    }
}
