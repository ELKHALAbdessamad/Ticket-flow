package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.dto.request.TicketTierRequest;
import com.ticketflow.eventservice.dto.response.TicketTierResponse;
import com.ticketflow.eventservice.service.TicketTierService;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import com.ticketflow.eventservice.service.OrganizerIdentity;
import org.springframework.security.access.prepost.PreAuthorize;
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

    private final TicketTierService service;

    private final OrganizerIdentity organizerIdentity;

    public TicketTierController(TicketTierService service, OrganizerIdentity organizerIdentity) {
        this.service = service;
        this.organizerIdentity = organizerIdentity;
    }

    @GetMapping("/events/{eventId}/ticket-tiers")
    public List<TicketTierResponse> listPublic(@PathVariable Long eventId) {
        return service.listPublic(eventId).stream().map(TicketTierResponse::from).toList();
    }

    @PostMapping("/events/{eventId}/ticket-tiers")
    @PreAuthorize("hasRole('ORGANIZER')")
    public ResponseEntity<TicketTierResponse> create(@PathVariable Long eventId,
                                                     @Valid @RequestBody TicketTierRequest request, Principal principal) {
        TicketTierResponse response = TicketTierResponse.from(service.create(eventId, request, organizerIdentity.requireId(principal)));
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
                .buildAndExpand(response.id()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @GetMapping("/internal/events/{eventId}/ticket-tiers/{tierId}")
    public TicketTierResponse getInternal(@PathVariable Long eventId, @PathVariable Long tierId) {
        return TicketTierResponse.from(service.get(eventId, tierId));
    }

    @GetMapping("/ticket-tiers/{id}")
    public TicketTierResponse get(@PathVariable Long id) {
        var tier = service.getPublicById(id);
        return TicketTierResponse.from(tier);
    }

    @PutMapping("/ticket-tiers/{id}")
    @PreAuthorize("hasRole('ORGANIZER')")
    public TicketTierResponse update(@PathVariable Long id, @Valid @RequestBody TicketTierRequest request, Principal principal) {
        return TicketTierResponse.from(service.update(id, request, organizerIdentity.requireId(principal)));
    }

    @DeleteMapping("/ticket-tiers/{id}")
    @PreAuthorize("hasRole('ORGANIZER')")
    public ResponseEntity<Void> delete(@PathVariable Long id, Principal principal) {
        service.delete(id, organizerIdentity.requireId(principal));
        return ResponseEntity.noContent().build();
    }
}
