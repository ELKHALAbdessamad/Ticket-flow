package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.client.CustomerServiceClient;
import com.ticketflow.ticketservice.dto.TicketRequest;
import com.ticketflow.ticketservice.dto.TicketResponse;
import com.ticketflow.ticketservice.service.TicketService;
import com.ticketflow.ticketservice.service.BookingTicketListener;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/tickets")
@Slf4j
@Tag(name = "Ticket Management", description = "Endpoints for ticket generation, validation and retrieval")
public class TicketController {

    private final TicketService ticketService;
    private final BookingTicketListener bookingTickets;
    private final CustomerServiceClient customerClient;

    public TicketController(TicketService ticketService,
                          BookingTicketListener bookingTickets,
                          CustomerServiceClient customerClient) {
        this.ticketService = ticketService;
        this.bookingTickets = bookingTickets;
        this.customerClient = customerClient;
    }

    @PostMapping
    @Operation(summary = "Generate tickets for a booking", description = "Creates tickets with QR codes. Idempotent using idempotencyKey.")
    public ResponseEntity<List<TicketResponse>> generateTickets(@Valid @RequestBody TicketRequest request) {
        log.info("Generating tickets for booking: {}, idempotencyKey: {}", 
                 request.bookingId(), request.idempotencyKey());
        
        List<TicketResponse> tickets = bookingTickets.issueConfirmed(request.bookingId());
        
        return ResponseEntity.status(HttpStatus.CREATED).body(tickets);
    }

    @PostMapping("/{ticketCode}/validate")
    @Operation(summary = "Validate a ticket", description = "Marks a ticket as validated using its unique code")
    public ResponseEntity<TicketResponse> validateTicket(@PathVariable String ticketCode) {
        log.info("Validating ticket: {}", ticketCode);
        
        TicketResponse ticket = ticketService.validateTicket(ticketCode);
        
        return ResponseEntity.ok(ticket);
    }

    @GetMapping("/{ticketCode}")
    @Operation(summary = "Get ticket by code", description = "Retrieve a ticket by its unique code")
    public ResponseEntity<TicketResponse> getTicketByCode(@PathVariable String ticketCode) {
        log.info("Fetching ticket: {}", ticketCode);
        
        TicketResponse ticket = ticketService.getTicket(ticketCode);
        
        return ResponseEntity.ok(ticket);
    }

    @GetMapping("/booking/{bookingId}")
    @Operation(summary = "Get tickets by booking ID", description = "Retrieve all tickets for a specific booking")
    public ResponseEntity<List<TicketResponse>> getTicketsByBookingId(@PathVariable Long bookingId) {
        log.info("Fetching tickets for booking: {}", bookingId);
        
        List<TicketResponse> tickets = ticketService.getTicketsByBookingId(bookingId);
        
        return ResponseEntity.ok(tickets);
    }

    @GetMapping("/customer/me")
    @Operation(summary = "Get authenticated customer's tickets", 
               description = "Returns tickets for the customer identified by JWT email claim")
    public ResponseEntity<List<TicketResponse>> getMyTickets(@AuthenticationPrincipal Jwt principal) {
        if (principal == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        String email = principal.getClaimAsString("email");
        if (email == null || email.isBlank() || !Boolean.TRUE.equals(principal.getClaimAsBoolean("email_verified"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var customer = customerClient.getByEmail(email);
        if (!Boolean.TRUE.equals(customer.active())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        List<TicketResponse> tickets = ticketService.getTicketsByCustomerId(customer.id());
        
        return ResponseEntity.ok(tickets);
    }

    @GetMapping("/customer/{customerId}")
    @Operation(summary = "Get tickets by customer ID", description = "Retrieve all tickets for a specific customer")
    public ResponseEntity<List<TicketResponse>> getTicketsByCustomerId(@PathVariable Long customerId) {
        log.info("Fetching tickets for customer: {}", customerId);
        
        List<TicketResponse> tickets = ticketService.getTicketsByCustomerId(customerId);
        
        return ResponseEntity.ok(tickets);
    }

    @DeleteMapping("/booking/{bookingId}")
    @Operation(summary = "Cancel tickets for booking", description = "Internal endpoint to cancel all tickets for a booking")
    public ResponseEntity<Void> cancelTicketsForBooking(@PathVariable Long bookingId) {
        log.info("Cancelling tickets for booking: {}", bookingId);
        
        ticketService.cancelTicketsForBooking(bookingId);
        
        return ResponseEntity.noContent().build();
    }
}
