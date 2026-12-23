package com.ticketflow.mcpserver.service;

import com.ticketflow.mcpserver.client.BookingServiceClient;
import com.ticketflow.mcpserver.client.EventServiceClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.util.Map;

@Service
public class ToolInvocationService {
    private final EventServiceClient eventServiceClient;
    private final BookingServiceClient bookingServiceClient;
    private final ToolService toolService;

    public ToolInvocationService(EventServiceClient eventServiceClient,
                                BookingServiceClient bookingServiceClient,
                                ToolService toolService) {
        this.eventServiceClient = eventServiceClient;
        this.bookingServiceClient = bookingServiceClient;
        this.toolService = toolService;
    }

    public Mono<Object> invokeTool(String toolName, Map<String, Object> params, Authentication auth) {
        if (toolService.getToolByName(toolName) == null) {
            return Mono.error(new IllegalArgumentException("Tool not found: " + toolName));
        }

        return switch (toolName) {
            case "search_public_events" -> handleSearchPublicEvents(params);
            case "get_public_event" -> handleGetPublicEvent(params);
            case "get_my_bookings" -> handleGetMyBookings(params, auth);
            case "get_booking_status" -> handleGetBookingStatus(params, auth);
            default -> Mono.error(new IllegalArgumentException("Unknown tool: " + toolName));
        };
    }

    private Mono<Object> handleSearchPublicEvents(Map<String, Object> params) {
        String keyword = (String) params.getOrDefault("keyword", "");
        String location = (String) params.getOrDefault("location", "");
        int page = ((Number) params.getOrDefault("page", 0)).intValue();
        int size = ((Number) params.getOrDefault("size", 20)).intValue();

        return eventServiceClient.searchPublicEvents(keyword, location, page, size)
            .onErrorResume(e -> Mono.just("Error searching events: " + e.getMessage()))
            .cast(Object.class);
    }

    private Mono<Object> handleGetPublicEvent(Map<String, Object> params) {
        String eventId = (String) params.get("eventId");
        if (eventId == null || eventId.isBlank()) {
            return Mono.error(new IllegalArgumentException("eventId is required"));
        }

        return eventServiceClient.getPublicEvent(eventId)
            .cast(Object.class)
            .onErrorResume(e -> Mono.just("Error fetching event: " + e.getMessage()));
    }

    private Mono<Object> handleGetMyBookings(Map<String, Object> params, Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof Jwt)) {
            return Mono.error(new IllegalArgumentException("Authentication required"));
        }

        Jwt jwt = (Jwt) auth.getPrincipal();
        String accessToken = jwt.getTokenValue();
        int page = ((Number) params.getOrDefault("page", 0)).intValue();
        int size = ((Number) params.getOrDefault("size", 20)).intValue();

        return bookingServiceClient.getMyBookings(accessToken, page, size)
            .onErrorResume(e -> Mono.just("Error fetching bookings: " + e.getMessage()))
            .cast(Object.class);
    }

    private Mono<Object> handleGetBookingStatus(Map<String, Object> params, Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof Jwt)) {
            return Mono.error(new IllegalArgumentException("Authentication required"));
        }

        String bookingId = (String) params.get("bookingId");
        if (bookingId == null || bookingId.isBlank()) {
            return Mono.error(new IllegalArgumentException("bookingId is required"));
        }

        Jwt jwt = (Jwt) auth.getPrincipal();
        String accessToken = jwt.getTokenValue();

        return bookingServiceClient.getBookingStatus(bookingId, accessToken)
            .cast(Object.class)
            .onErrorResume(e -> Mono.just("Error fetching booking: " + e.getMessage()));
    }
}
