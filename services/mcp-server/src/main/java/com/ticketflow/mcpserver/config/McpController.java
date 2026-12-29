package com.ticketflow.mcpserver.config;

import com.ticketflow.mcpserver.model.McpError;
import com.ticketflow.mcpserver.model.McpResponse;
import com.ticketflow.mcpserver.model.ToolDefinition;
import com.ticketflow.mcpserver.service.ToolInvocationService;
import com.ticketflow.mcpserver.service.ToolService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/mcp")
@CrossOrigin(origins = "*")
public class McpController {
    private final ToolService toolService;
    private final ToolInvocationService toolInvocationService;

    public McpController(ToolService toolService, ToolInvocationService toolInvocationService) {
        this.toolService = toolService;
        this.toolInvocationService = toolInvocationService;
    }

    @PostMapping("/tools/list")
    public ResponseEntity<Map<String, Object>> listTools() {
        List<ToolDefinition> tools = toolService.getAllTools();
        return ResponseEntity.ok(Map.of(
            "jsonrpc", "2.0",
            "result", Map.of("tools", tools),
            "id", "tools-list"
        ));
    }

    @PostMapping("/tools/call")
    public Mono<ResponseEntity<McpResponse>> callTool(
            @RequestBody Map<String, Object> request,
            Authentication auth) {
        
        String toolName = (String) request.get("method");
        Map<String, Object> params = (Map<String, Object>) request.get("params");
        String id = (String) request.getOrDefault("id", "0");

        if (toolName == null || !toolName.startsWith("tools/")) {
            McpError error = new McpError(-32602, "Invalid method", null);
            McpResponse response = new McpResponse("2.0", null, error, id);
            return Mono.just(ResponseEntity.badRequest().body(response));
        }

        String actualToolName = toolName.substring(6); // Remove "tools/" prefix
        
        if (!isToolAuthorized(actualToolName, auth)) {
            McpError error = new McpError(-32700, "Tool not authorized", null);
            McpResponse response = new McpResponse("2.0", null, error, id);
            return Mono.just(ResponseEntity.status(403).body(response));
        }

        return toolInvocationService.invokeTool(actualToolName, params, auth)
            .map(result -> {
                McpResponse response = new McpResponse("2.0", result, null, id);
                return ResponseEntity.ok(response);
            })
            .onErrorResume(e -> {
                McpError error = new McpError(-32603, e.getMessage(), null);
                McpResponse response = new McpResponse("2.0", null, error, id);
                return Mono.just(ResponseEntity.status(400).body(response));
            });
    }

    private boolean isToolAuthorized(String toolName, Authentication auth) {
        // Public tools don't require auth
        if ("search_public_events".equals(toolName) || "get_public_event".equals(toolName)) {
            return true;
        }

        // Authenticated tools require valid JWT
        if ("get_my_bookings".equals(toolName) || "get_booking_status".equals(toolName)) {
            return auth != null && auth.isAuthenticated();
        }

        return false;
    }
}
