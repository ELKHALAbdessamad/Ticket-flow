package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.dto.request.TicketTierRequest;
import com.ticketflow.eventservice.dto.response.TicketTierResponse;
import com.ticketflow.eventservice.entities.EventStatus;
import com.ticketflow.eventservice.exceptions.ResourceNotFoundException;
import com.ticketflow.eventservice.service.EventService;
import com.ticketflow.eventservice.service.TicketTierService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/v1")
public class TicketTierController {

    private final TicketTierService ticketTierService;
    private final EventService eventService;

    public TicketTierController(TicketTierService ticketTierService, EventService eventService) {
        this.ticketTierService = ticketTierService;
        this.eventService = eventService;
    }

    @GetMapping("/internal/events/{eventId}/ticket-tiers")
    public List<TicketTierResponse> listForEventInternal(@PathVariable Long eventId) {
        eventService.getForManagement(eventId);
        return ticketTierService.listForEvent(eventId).stream().map(TicketTierResponse::from).toList();
    }

    @GetMapping("/events/{eventId}/ticket-tiers")
    public List<TicketTierResponse> listForEvent(@PathVariable Long eventId) {
        eventService.getPublic(eventId);
        return ticketTierService.listForEvent(eventId).stream().map(TicketTierResponse::from).toList();
    }

    @GetMapping("/ticket-tiers/{id}")
    public TicketTierResponse get(@PathVariable Long id) {
        var tier = ticketTierService.get(id);
        if (tier.getEvent().getStatus() != EventStatus.PUBLISHED) {
            throw new ResourceNotFoundException("Ticket tier", id);
        }
        return TicketTierResponse.from(tier);
    }

    @GetMapping("/internal/events/{eventId}/ticket-tiers/{ticketTierId}")
    public TicketTierResponse getInternal(@PathVariable Long eventId, @PathVariable Long ticketTierId) {
        eventService.getForManagement(eventId);
        var tier = ticketTierService.get(ticketTierId);
        if (!tier.getEvent().getId().equals(eventId)) {
            throw new ResourceNotFoundException("Ticket tier", ticketTierId);
        }
        return TicketTierResponse.from(tier);
    }

    @PostMapping("/events/{eventId}/ticket-tiers")
    public ResponseEntity<TicketTierResponse> create(@PathVariable Long eventId,
                                                      @Valid @RequestBody TicketTierRequest request) {
        TicketTierResponse tier = TicketTierResponse.from(ticketTierService.create(eventId, request));
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/v1/ticket-tiers/{id}").buildAndExpand(tier.id()).toUri();
        return ResponseEntity.created(location).body(tier);
    }

    @PutMapping("/ticket-tiers/{id}")
    public TicketTierResponse update(@PathVariable Long id, @Valid @RequestBody TicketTierRequest request) {
        return TicketTierResponse.from(ticketTierService.update(id, request));
    }

    @DeleteMapping("/ticket-tiers/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        ticketTierService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
