package com.ticketflow.mcpserver.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ticketflow.mcpserver.model.ToolDefinition;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class ToolService {
    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<ToolDefinition> getAllTools() {
        return List.of(
            new ToolDefinition(
                "search_public_events",
                "Search for published events by keyword, location, date range",
                Map.of(
                    "type", "object",
                    "properties", Map.of(
                        "keyword", Map.of("type", "string", "description", "Search keyword"),
                        "location", Map.of("type", "string", "description", "Event location"),
                        "page", Map.of("type", "integer", "description", "Page number (0-indexed)", "default", 0),
                        "size", Map.of("type", "integer", "description", "Results per page", "default", 20)
                    ),
                    "required", List.of()
                )
            ),
            new ToolDefinition(
                "get_public_event",
                "Get details of a public event",
                Map.of(
                    "type", "object",
                    "properties", Map.of(
                        "eventId", Map.of("type", "string", "description", "Event ID")
                    ),
                    "required", List.of("eventId")
                )
            ),
            new ToolDefinition(
                "get_my_bookings",
                "Get the authenticated user's bookings",
                Map.of(
                    "type", "object",
                    "properties", Map.of(
                        "page", Map.of("type", "integer", "description", "Page number (0-indexed)", "default", 0),
                        "size", Map.of("type", "integer", "description", "Results per page", "default", 20)
                    ),
                    "required", List.of()
                )
            ),
            new ToolDefinition(
                "get_booking_status",
                "Get status of a booking belonging to the authenticated user",
                Map.of(
                    "type", "object",
                    "properties", Map.of(
                        "bookingId", Map.of("type", "string", "description", "Booking ID")
                    ),
                    "required", List.of("bookingId")
                )
            )
        );
    }

    public ToolDefinition getToolByName(String name) {
        return getAllTools().stream()
            .filter(t -> t.name().equals(name))
            .findFirst()
            .orElse(null);
    }
}
