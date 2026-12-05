package com.ticketflow.eventservice.mapper;

import com.ticketflow.eventservice.dto.response.CategoryResponse;
import com.ticketflow.eventservice.dto.response.EventResponse;
import com.ticketflow.eventservice.dto.response.TicketTierResponse;
import com.ticketflow.eventservice.dto.response.VenueResponse;
import com.ticketflow.eventservice.entities.Category;
import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.TicketTier;
import com.ticketflow.eventservice.entities.Venue;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingConstants;

import java.util.List;

@Mapper(componentModel = MappingConstants.ComponentModel.SPRING)
public interface EventMapper {

    @Mapping(target = "venue", source = "venue")
    @Mapping(target = "category", source = "category")
    @Mapping(target = "ticketTiers", source = "ticketTiers")
    EventResponse toEventResponse(Event event);

    List<EventResponse> toEventResponseList(List<Event> events);

    VenueResponse toVenueResponse(Venue venue);

    CategoryResponse toCategoryResponse(Category category);

    TicketTierResponse toTicketTierResponse(TicketTier ticketTier);

    List<TicketTierResponse> toTicketTierResponseList(List<TicketTier> ticketTiers);
}
