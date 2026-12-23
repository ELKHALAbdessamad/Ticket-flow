package com.ticketflow.aiassistant.client;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Component
public class McpClient {
    private static final String VERSION = "2025-11-25";
    private final WebClient client;

    public McpClient(WebClient.Builder builder,
                     @Value("${mcp.server.url:http://mcp-server:8090}") String serverUrl) {
        this.client = builder.clone().baseUrl(serverUrl).build();
    }

    public Mono<String> callTool(String toolName, Map<String, Object> arguments, String accessToken) {
        Map<String, Object> initialize = rpc("initialize", Map.of("protocolVersion", VERSION,
                "capabilities", Map.of(), "clientInfo", Map.of("name", "ticketflow-web", "version", "1.0.0")));
        Map<String, Object> notification = Map.of("jsonrpc", "2.0", "method", "notifications/initialized");
        return post(initialize, accessToken).retrieve().bodyToMono(String.class)
                .then(post(notification, accessToken).retrieve().toBodilessEntity())
                .then(post(rpc("tools/call", Map.of("name", toolName, "arguments", arguments)), accessToken)
                        .retrieve().bodyToMono(String.class))
                .timeout(Duration.ofSeconds(10));
    }

    private WebClient.RequestHeadersSpec<?> post(Map<String, Object> body, String token) {
        return client.post().uri("/mcp")
                .header("MCP-Protocol-Version", VERSION)
                .headers(headers -> headers.setBearerAuth(token))
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON, MediaType.TEXT_EVENT_STREAM)
                .bodyValue(body);
    }

    private Map<String, Object> rpc(String method, Map<String, Object> params) {
        return Map.of("jsonrpc", "2.0", "id", UUID.randomUUID().toString(), "method", method, "params", params);
    }
}
