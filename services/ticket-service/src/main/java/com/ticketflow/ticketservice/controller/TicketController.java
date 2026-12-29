package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.client.CustomerServiceClient;
import com.ticketflow.ticketservice.dto.TicketRequest;
import com.ticketflow.ticketservice.dto.TicketResponse;
import com.ticketflow.ticketservice.service.BookingTicketListener;
import com.ticketflow.ticketservice.service.EntryControlService;
import com.ticketflow.ticketservice.service.EntryControlService.TicketGroupResponse;
import com.ticketflow.ticketservice.service.TicketService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/tickets")
@Slf4j
@Tag(name = "Ticket Management", description = "Endpoints for ticket generation, validation and retrieval")
public class TicketController {

    private final TicketService ticketService;
    private final BookingTicketListener bookingTickets;
    private final CustomerServiceClient customerClient;
    private final EntryControlService entryControl;
    private final RestClient events;

    public TicketController(TicketService ticketService,
                            BookingTicketListener bookingTickets,
                            CustomerServiceClient customerClient,
                            EntryControlService entryControl,
                            RestClient.Builder http,
                            @Value("${ticketflow.clients.event-url:http://localhost:8082}") String eventUrl) {
        this.ticketService = ticketService;
        this.bookingTickets = bookingTickets;
        this.customerClient = customerClient;
        this.entryControl = entryControl;
        this.events = http.clone().baseUrl(eventUrl).build();
    }

    @PostMapping
    @Operation(summary = "Generate tickets for a booking", description = "Creates tickets with QR codes. Idempotent using idempotencyKey.")
    public ResponseEntity<List<TicketResponse>> generateTickets(@Valid @RequestBody TicketRequest request) {
        log.info("Generating tickets for booking: {}", request.bookingId());
        List<TicketResponse> tickets = bookingTickets.issueConfirmed(request.bookingId());
        return ResponseEntity.status(HttpStatus.CREATED).body(tickets);
    }

    @PostMapping("/{ticketCode}/validate")
    @Operation(summary = "Validate a ticket", description = "Marks a ticket as validated using its unique code")
    public EntryResult validateTicket(@PathVariable String ticketCode, @AuthenticationPrincipal Jwt principal) {
        if (principal == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        Map<String, Object> realmAccess = principal.getClaimAsMap("realm_access");
        boolean allowed = realmAccess != null
                && realmAccess.get("roles") instanceof Collection<?> roles
                && (roles.contains("ORGANIZER") || roles.contains("ENTRY_AGENT"));
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        var ticket = ticketService.getTicket(ticketCode);
        entryControl.verifyEntryAccess(ticket.eventId(), principal);
        var validated = ticketService.validateTicket(ticketCode);
        return new EntryResult(validated.eventTitle(), validated.ticketTierName(), validated.validatedAt());
    }

    public record EntryResult(String eventTitle, String ticketTierName, Instant validatedAt) {}

    @GetMapping("/{ticketCode}")
    @Operation(summary = "Get ticket by code", description = "Retrieve a ticket by its unique code")
    public ResponseEntity<TicketResponse> getTicketByCode(@PathVariable String ticketCode) {
        return ResponseEntity.ok(ticketService.getTicket(ticketCode));
    }

    @GetMapping("/booking/{bookingId}")
    @Operation(summary = "Get tickets by booking ID", description = "Retrieve all tickets for a specific booking")
    public ResponseEntity<List<TicketResponse>> getTicketsByBookingId(@PathVariable Long bookingId) {
        return ResponseEntity.ok(ticketService.getTicketsByBookingId(bookingId));
    }

    @GetMapping("/customer/me")
    @Operation(summary = "Get authenticated customer's tickets",
            description = "Returns tickets for the customer identified by JWT email claim")
    public ResponseEntity<List<TicketResponse>> getMyTickets(@AuthenticationPrincipal Jwt principal) {
        Long customerId = resolveAuthenticatedCustomerId(principal);
        return ResponseEntity.ok(ticketService.getTicketsByCustomerId(customerId));
    }

    @GetMapping("/customer/me/groups")
    @Operation(summary = "Get authenticated customer's group QR passes",
            description = "Returns distinct opaque group QR codes for multi-ticket bookings")
    public ResponseEntity<List<TicketGroupResponse>> getMyTicketGroups(@AuthenticationPrincipal Jwt principal) {
        Long customerId = resolveAuthenticatedCustomerId(principal);
        return ResponseEntity.ok(entryControl.getOrCreateGroupsForCustomer(customerId));
    }

    @GetMapping("/customer/me/{ticketId}/event-info")
    @Operation(summary = "Get event date and venue for a ticket owned by the authenticated customer",
            description = "Works even when the event is closed and no longer in the public catalog")
    public TicketEventInfo getEventInfoForMyTicket(@PathVariable Long ticketId,
                                                   @AuthenticationPrincipal Jwt principal) {
        Long customerId = resolveAuthenticatedCustomerId(principal);
        TicketResponse ticket = ticketService.getTicketsByCustomerId(customerId).stream()
                .filter(t -> ticketId.equals(t.id()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable"));
        try {
            InternalEvent event = events.get()
                    .uri("/api/v1/internal/events/{id}", ticket.eventId())
                    .headers(headers -> headers.setBearerAuth(principal.getTokenValue()))
                    .retrieve()
                    .body(InternalEvent.class);
            if (event == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            }
            String venue = event.venue() == null ? "" : List.of(
                    event.venue().name() == null ? "" : event.venue().name(),
                    event.venue().city() == null ? "" : event.venue().city())
                    .stream().filter(s -> !s.isBlank()).reduce((a, b) -> a + ", " + b).orElse("");
            return new TicketEventInfo(event.title(), event.startDateTime(), venue);
        } catch (RestClientResponseException error) {
            throw new ResponseStatusException(error.getStatusCode().is4xxClientError()
                    ? HttpStatus.NOT_FOUND : HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    @GetMapping("/customer/{customerId}")
    @Operation(summary = "Get tickets by customer ID", description = "Retrieve all tickets for a specific customer")
    public ResponseEntity<List<TicketResponse>> getTicketsByCustomerId(@PathVariable Long customerId) {
        return ResponseEntity.ok(ticketService.getTicketsByCustomerId(customerId));
    }

    @DeleteMapping("/booking/{bookingId}")
    @Operation(summary = "Cancel tickets for booking", description = "Internal endpoint to cancel all tickets for a booking")
    public ResponseEntity<Void> cancelTicketsForBooking(@PathVariable Long bookingId) {
        ticketService.cancelTicketsForBooking(bookingId);
        return ResponseEntity.noContent().build();
    }

    private Long resolveAuthenticatedCustomerId(Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        String email = principal.getClaimAsString("email");
        if (email == null || email.isBlank() || !Boolean.TRUE.equals(principal.getClaimAsBoolean("email_verified"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var customer = customerClient.getByEmail(email);
        if (!Boolean.TRUE.equals(customer.active())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return customer.id();
    }

    public record TicketEventInfo(String title, Instant startDateTime, String venue) {}
    record InternalEvent(String title, Instant startDateTime, InternalVenue venue) {}
    record InternalVenue(String name, String city) {}
}
