package com.ticketflow.bookingservice.controllers;

import com.ticketflow.bookingservice.clients.EventServiceClient;
import com.ticketflow.bookingservice.dto.response.OrganizerBookingRow;
import com.ticketflow.bookingservice.dto.response.PageResponse;
import com.ticketflow.bookingservice.entities.BookingStatus;
import com.ticketflow.bookingservice.repos.BookingRepo;
import feign.FeignException;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Validated
public class OrganizerBookingController {
    private final EventServiceClient events;
    private final BookingRepo bookings;

    public OrganizerBookingController(EventServiceClient events, BookingRepo bookings) {
        this.events = events;
        this.bookings = bookings;
    }

    @GetMapping("/api/v1/bookings/organizer/events/{eventId}")
    public PageResponse<OrganizerBookingRow> list(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable @Positive Long eventId,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) Instant createdFrom,
            @RequestParam(required = false) Instant createdBefore,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
        if (realm == null || !(realm.get("roles") instanceof Collection<?> roles)
                || !roles.contains("ORGANIZER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        try {
            events.getManagedEvent(eventId, "Bearer " + jwt.getTokenValue());
        } catch (FeignException e) {
            if (e.status() == 401 || e.status() == 403 || e.status() == 404 || e.status() == 409) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            }
            throw e;
        }
        if (createdFrom != null && createdBefore != null && !createdFrom.isBefore(createdBefore)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return PageResponse.from(bookings.findOrganizerRows(eventId, status, createdFrom, createdBefore,
                PageRequest.of(page, size)));
    }
}
