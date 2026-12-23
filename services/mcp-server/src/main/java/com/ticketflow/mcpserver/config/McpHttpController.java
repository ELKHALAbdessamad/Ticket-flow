package com.ticketflow.mcpserver.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ticketflow.mcpserver.service.ToolInvocationService;
import com.ticketflow.mcpserver.service.ToolService;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
public class McpHttpController {
    private static final String VERSION = "2025-11-25";
    private final ToolInvocationService invocation;
    private final ToolService tools;
    private final ObjectMapper mapper = new ObjectMapper();

    public McpHttpController(ToolInvocationService invocation, ToolService tools) {
        this.invocation = invocation;
        this.tools = tools;
    }

    @PostMapping(path = "/mcp", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public Mono<ResponseEntity<Map<String, Object>>> request(
            @RequestBody Map<String, Object> request,
            @RequestHeader(name = "Origin", required = false) String origin,
            @RequestHeader(name = "MCP-Protocol-Version", required = false) String version,
            Authentication authentication) {
        if (origin != null) {
            return Mono.just(ResponseEntity.status(403).build());
        }
        Object id = request.get("id");
        Object method = request.get("method");
        if (!"2.0".equals(request.get("jsonrpc")) || !(method instanceof String name)
                || (id != null && !(id instanceof String) && !(id instanceof Number))) {
            return Mono.just(error(null, -32600, "Invalid request"));
        }
        if (version != null && !VERSION.equals(version)) {
            return Mono.just(ResponseEntity.badRequest().build());
        }
        if (id == null) {
            return Mono.just(name.startsWith("notifications/")
                    ? ResponseEntity.accepted().build()
                    : ResponseEntity.badRequest().build());
        }
        return switch (name) {
            case "initialize" -> Mono.just(success(id, Map.of("protocolVersion", VERSION,
                    "capabilities", Map.of("tools", Map.of()),
                    "serverInfo", Map.of("name", "ticketflow", "version", "1.0.0"))));
            case "ping" -> Mono.just(success(id, Map.of()));
            case "tools/list" -> Mono.just(success(id, Map.of("tools", tools.getAllTools())));
            case "tools/call" -> call(id, request.get("params"), authentication);
            default -> Mono.just(error(id, -32601, "Unknown method"));
        };
    }

    private Mono<ResponseEntity<Map<String, Object>>> call(Object id, Object parameters, Authentication auth) {
        if (!(parameters instanceof Map<?, ?> params) || !(params.get("name") instanceof String name)
                || tools.getToolByName(name) == null) {
            return Mono.just(error(id, -32602, "Unknown tool"));
        }
        Object rawArguments = params.get("arguments");
        if (rawArguments != null && !(rawArguments instanceof Map<?, ?>)) {
            return Mono.just(error(id, -32602, "Invalid arguments"));
        }
        Map<?, ?> arguments = rawArguments instanceof Map<?, ?> values ? values : Map.of();
        Map<String, Object> validated = new LinkedHashMap<>();
        for (var entry : arguments.entrySet()) {
            if (!(entry.getKey() instanceof String key) || !validArgument(name, key, entry.getValue())) {
                return Mono.just(error(id, -32602, "Invalid arguments"));
            }
            validated.put(key, entry.getValue());
        }
        if (name.equals("get_public_event") && !validated.containsKey("eventId")
                || name.equals("get_booking_status") && !validated.containsKey("bookingId")) {
            return Mono.just(error(id, -32602, "Required argument missing"));
        }
        return invocation.invokeTool(name, validated, auth)
                .flatMap(result -> Mono.fromCallable(() -> {
                    String json = result instanceof String text ? text : mapper.writeValueAsString(result);
                    Object structure = mapper.readValue(json, Object.class);
                    if (!(structure instanceof Map<?, ?>)) {
                        throw new IllegalStateException("Invalid business response");
                    }
                    return success(id, Map.of("content", java.util.List.of(Map.of("type", "text", "text", json)),
                            "structuredContent", structure, "isError", false));
                }))
                .onErrorReturn(success(id, Map.of("isError", true, "content", java.util.List.of(
                        Map.of("type", "text", "text", "TicketFlow data unavailable")))));
    }

    private boolean validArgument(String tool, String key, Object value) {
        return switch (key) {
            case "keyword", "location" -> tool.equals("search_public_events")
                    && value instanceof String text && text.length() <= 100;
            case "page", "size" -> (tool.equals("search_public_events") || tool.equals("get_my_bookings"))
                    && value instanceof Integer number && (key.equals("page")
                            ? number >= 0 && number <= 1000 : number >= 1 && number <= 20);
            case "eventId" -> tool.equals("get_public_event") && value instanceof String text
                    && text.matches("[1-9][0-9]{0,17}");
            case "bookingId" -> tool.equals("get_booking_status") && value instanceof String text
                    && text.matches("[A-Za-z0-9-]{1,36}");
            default -> false;
        };
    }

    private ResponseEntity<Map<String, Object>> success(Object id, Object result) {
        return ResponseEntity.ok(Map.of("jsonrpc", "2.0", "id", id, "result", result));
    }

    private ResponseEntity<Map<String, Object>> error(Object id, int code, String message) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("jsonrpc", "2.0");
        response.put("id", id);
        response.put("error", Map.of("code", code, "message", message));
        return ResponseEntity.ok(response);
    }
}
