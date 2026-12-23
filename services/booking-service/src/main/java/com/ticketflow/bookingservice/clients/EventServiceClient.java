package com.ticketflow.bookingservice.clients;

import com.ticketflow.bookingservice.clients.dto.EventServiceEventResponse;
import com.ticketflow.bookingservice.clients.dto.EventServiceTicketTierResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "event-service", url = "${ticketflow.clients.event-service.url:}")
public interface EventServiceClient {

    @GetMapping("/api/v1/management/events/{eventId}/ownership")
    void getManagedEvent(@PathVariable("eventId") Long eventId,
                         @org.springframework.web.bind.annotation.RequestHeader("Authorization") String authorization);

    @GetMapping("/api/v1/internal/events/{eventId}")
    EventServiceEventResponse getEvent(@PathVariable("eventId") Long eventId);

    @GetMapping("/api/v1/internal/events/{eventId}/ticket-tiers/{tierId}")
    EventServiceTicketTierResponse getTicketTier(
            @PathVariable("eventId") Long eventId,
            @PathVariable("tierId") Long tierId);
}
