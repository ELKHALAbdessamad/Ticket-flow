package com.ticketflow.eventservice.dto.response;

import com.ticketflow.eventservice.entities.TicketTypeTemplate;

public record TicketTypeTemplateResponse(
        Long id,
        String name,
        String description,
        Integer basePricePercentage) {

    public static TicketTypeTemplateResponse from(TicketTypeTemplate template) {
        return new TicketTypeTemplateResponse(
                template.getId(),
                template.getName(),
                template.getDescription(),
                template.getBasePricePercentage());
    }
}
