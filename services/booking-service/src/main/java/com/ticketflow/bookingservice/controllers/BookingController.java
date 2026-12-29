package com.ticketflow.bookingservice.controllers;

import com.ticketflow.bookingservice.clients.CustomerServiceClient;
import com.ticketflow.bookingservice.dto.request.CreateBookingRequest;
import com.ticketflow.bookingservice.dto.response.BookingResponse;
import com.ticketflow.bookingservice.dto.response.BookingStatisticsResponse;
import com.ticketflow.bookingservice.dto.response.PageResponse;
import com.ticketflow.bookingservice.service.BookingCancellationService;
import com.ticketflow.bookingservice.service.BookingService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@Validated
@RestController
@RequestMapping("/api/v1/bookings")
@Tag(name = "Bookings", description = "Temporary ticket reservations and customer booking history")
public class BookingController {

    private final BookingService bookingService;
    private final BookingCancellationService cancellationService;
    private final CustomerServiceClient customerClient;

    public BookingController(BookingService bookingService, 
                           BookingCancellationService cancellationService,
                           CustomerServiceClient customerClient) {
        this.bookingService = bookingService;
        this.cancellationService = cancellationService;
        this.customerClient = customerClient;
    }

    @PostMapping
    @Operation(summary = "Create a temporary booking",
            description = "Checks the published event and ticket tiers, atomically holds inventory, and returns a "
                    + "PENDING_PAYMENT booking with a configured expiry. Retry with the same customer and "
                    + "idempotencyKey to receive the original booking.",
            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    required = true, content = @Content(schema = @Schema(implementation = CreateBookingRequest.class),
                    examples = @ExampleObject(value = """
                            {"eventId":12,"customerId":42,"lines":[{"ticketTierId":31,"quantity":2}],
                             "idempotencyKey":"checkout-42-a81c4f"}
                            """))),
            responses = {
                    @ApiResponse(responseCode = "201", description = "Temporary booking created"),
                    @ApiResponse(responseCode = "400", description = "Invalid request"),
                    @ApiResponse(responseCode = "404", description = "Event or ticket tier not found"),
                    @ApiResponse(responseCode = "409", description = "Inventory, eligibility or idempotency conflict"),
                    @ApiResponse(responseCode = "503", description = "Event Service unavailable")
            })
    public ResponseEntity<BookingResponse> create(@Valid @RequestBody CreateBookingRequest request) {
        BookingResponse created = BookingResponse.from(bookingService.create(request));
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
                .buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a booking by ID", description = "Returns booking and immutable price snapshots.")
    @ApiResponse(responseCode = "200", description = "Booking found")
    @ApiResponse(responseCode = "404", description = "Booking not found")
    public BookingResponse get(@PathVariable @Positive Long id) {
        return BookingResponse.from(bookingService.get(id));
    }

    @GetMapping("/reference/{reference}")
    @Operation(summary = "Get a booking by its public reference")
    @ApiResponse(responseCode = "200", description = "Booking found")
    @ApiResponse(responseCode = "404", description = "Booking reference not found")
    public BookingResponse getByReference(@PathVariable String reference) {
        return BookingResponse.from(bookingService.getByReference(reference));
    }

    @GetMapping("/customer/me")
    @Operation(summary = "Get authenticated customer's bookings",
            description = "Returns bookings for the customer identified by JWT email claim")
    public PageResponse<BookingResponse> listForMe(
            @AuthenticationPrincipal Jwt principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(bookingService.listForCustomer(customerId(principal), page, size)
                .map(BookingResponse::from));
    }

    @GetMapping("/customer/me/reference/{reference}")
    public BookingResponse getMyBooking(@AuthenticationPrincipal Jwt principal, @PathVariable String reference) {
        Long owner = customerId(principal);
        return requireOwnedBooking(owner, BookingResponse.from(bookingService.getByReference(reference)));
    }

    @GetMapping("/customer/me/{id}")
    public BookingResponse getMyBookingById(@AuthenticationPrincipal Jwt principal, @PathVariable @Positive Long id) {
        Long owner = customerId(principal);
        return requireOwnedBooking(owner, BookingResponse.from(bookingService.get(id)));
    }

    private BookingResponse requireOwnedBooking(Long owner, BookingResponse booking) {
        if (!owner.equals(booking.customerId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return booking;
    }

    private Long customerId(Jwt principal) {
        String email = principal.getClaimAsString("email");
        if (email == null || email.isBlank() || !Boolean.TRUE.equals(principal.getClaimAsBoolean("email_verified"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return customerClient.getByEmail(email).id();
    }

    @GetMapping("/customer/{customerId}")
    @Operation(summary = "List a customer's bookings",
            description = "Development endpoint. Replace customerId with the authenticated principal when security is enabled.")
    public PageResponse<BookingResponse> listForCustomer(
            @PathVariable @Positive Long customerId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(bookingService.listForCustomer(customerId, page, size).map(BookingResponse::from));
    }

    @GetMapping("/customer/{customerId}/statistics")
    @Operation(summary = "Summarize a customer's confirmed bookings")
    public BookingStatisticsResponse statisticsForCustomer(@PathVariable @Positive Long customerId) {
        return bookingService.statisticsForCustomer(customerId);
    }

    @PatchMapping("/{id}/cancel")
    @Operation(summary = "Cancel a booking",
            description = "Pending bookings are cancelled and their held inventory is released atomically. "
                    + "Confirmed bookings require an asynchronous check for unused tickets.")
    @ApiResponse(responseCode = "202", description = "Confirmed booking cancellation requested")
    @ApiResponse(responseCode = "200", description = "Booking cancelled")
    @ApiResponse(responseCode = "404", description = "Booking not found")
    @ApiResponse(responseCode = "409", description = "Booking is not pending payment")
    public ResponseEntity<BookingResponse> cancel(@PathVariable @Positive Long id) {
        var booking = cancellationService.cancel(id);
        var response = BookingResponse.from(booking);
        return booking.getStatus() == com.ticketflow.bookingservice.entities.BookingStatus.CONFIRMED
                ? ResponseEntity.accepted().body(response) : ResponseEntity.ok(response);
    }
}
