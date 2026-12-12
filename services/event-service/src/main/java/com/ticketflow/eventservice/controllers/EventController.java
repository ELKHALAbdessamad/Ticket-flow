package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import com.ticketflow.eventservice.dto.request.EventRequest;
import com.ticketflow.eventservice.dto.response.EventResponse;
import com.ticketflow.eventservice.dto.response.PageResponse;
import com.ticketflow.eventservice.service.EventService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.math.BigDecimal;
import java.net.URI;
import java.security.Principal;
import java.time.Instant;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@Validated
@RestController
@RequestMapping("/api/v1")
public class EventController {

    private final EventService eventService;
    private final CustomerServiceClient customerClient;

    public EventController(EventService eventService, CustomerServiceClient customerClient) {
        this.eventService = eventService;
        this.customerClient = customerClient;
    }

    @GetMapping("/events")
    public PageResponse<EventResponse> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String venue,
            @RequestParam(required = false) Instant dateFrom,
            @RequestParam(required = false) Instant dateTo,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "startDateTime") String sort,
            @RequestParam(defaultValue = "asc") String direction) {
        if (categoryId != null && categoryId <= 0) {
            throw new IllegalArgumentException("categoryId must be positive");
        }
        if ((minPrice != null && minPrice.signum() < 0) || (maxPrice != null && maxPrice.signum() < 0)) {
            throw new IllegalArgumentException("Price filters cannot be negative");
        }
        String property = switch (sort) {
            case "title" -> "title";
            case "createdAt" -> "createdAt";
            case "updatedAt" -> "updatedAt";
            case "startDateTime" -> "startDateTime";
            default -> throw new IllegalArgumentException("Unsupported sort field");
        };
        Sort.Direction sortDirection;
        try {
            sortDirection = Sort.Direction.fromString(direction);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("direction must be asc or desc");
        }
        var result = eventService.searchPublished(keyword, categoryId, city, venue, dateFrom, dateTo,
                minPrice, maxPrice, PageRequest.of(page, size, Sort.by(sortDirection, property)));
        return PageResponse.from(result.map(EventResponse::from));
    }

    @GetMapping("/events/{id}")
    public EventResponse getPublic(@PathVariable Long id) {
        return EventResponse.from(eventService.getPublic(id));
    }

    @GetMapping("/management/events/{id}")
    public EventResponse getForManagement(@PathVariable Long id) {
        return EventResponse.from(eventService.getForManagement(id));
    }

    @GetMapping("/internal/events/{id}")
    public EventResponse getInternal(@PathVariable Long id) {
        return EventResponse.from(eventService.getForManagement(id));
    }

    @PostMapping("/events")
    public ResponseEntity<EventResponse> create(@Valid @RequestBody EventRequest request, Principal principal) {
        Long organizerId = extractOrganizerId(principal);
        EventResponse created = EventResponse.from(eventService.create(request, organizerId));
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
                .buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/events/organizer/me")
    public PageResponse<EventResponse> getMyEvents(
            Principal principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        Long organizerId = extractOrganizerId(principal);
        var result = eventService.getOrganizerEvents(organizerId, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return PageResponse.from(result.map(EventResponse::from));
    }

    private Long extractOrganizerId(Principal principal) {
        if (principal == null || principal.getName() == null) {
            throw new IllegalStateException("Authentication required");
        }
        // Resolve email from JWT to customerId via Customer Service
        // customerId is used as organizerId (1 Customer = 1 Organizer)
        String email = principal.getName();
        var customer = customerClient.getByEmail(email);
        return customer.id();
    }

    @PutMapping("/events/{id}")
    public EventResponse update(@PathVariable Long id, @Valid @RequestBody EventRequest request, Principal principal) {
        // Always require authentication (no null Principal bypass)
        Long organizerId = extractOrganizerId(principal);
        return EventResponse.from(eventService.update(id, request, organizerId));
    }

    @DeleteMapping("/events/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Principal principal) {
        // Always require authentication
        Long organizerId = extractOrganizerId(principal);
        eventService.delete(id, organizerId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/events/{id}/publish")
    public EventResponse publish(@PathVariable Long id, Principal principal) {
        // Always require authentication
        Long organizerId = extractOrganizerId(principal);
        return EventResponse.from(eventService.publish(id, organizerId));
    }

    @PatchMapping("/events/{id}/close")
    public EventResponse close(@PathVariable Long id, Principal principal) {
        // Always require authentication
        Long organizerId = extractOrganizerId(principal);
        return EventResponse.from(eventService.close(id, organizerId));
    }

    @PatchMapping("/events/{id}/cancel")
    public EventResponse cancel(@PathVariable Long id, Principal principal) {
        // Always require authentication
        Long organizerId = extractOrganizerId(principal);
        return EventResponse.from(eventService.cancel(id, organizerId));
    }

    @GetMapping("/admin/events")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<EventResponse> getAllEventsAdmin(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        var result = eventService.getAllEvents(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return PageResponse.from(result.map(EventResponse::from));
    }
}
