package com.ticketflow.eventservice.dto.response;

import com.ticketflow.eventservice.entities.TicketTier;
import java.math.BigDecimal;
import java.time.Instant;

public record TicketTierResponse(Long id, String name, String description, BigDecimal price,
                                 int quantity, Instant salesStartDate, Instant salesEndDate,
                                 Long eventId) {
    public static TicketTierResponse from(TicketTier tier) {
        return new TicketTierResponse(tier.getId(), tier.getName(), tier.getDescription(),
                tier.getPrice(), tier.getQuantity(), tier.getSalesStartDate(), tier.getSalesEndDate(),
                tier.getEvent().getId());
    }
}
