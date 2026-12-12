package com.ticketflow.aiassistant.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.Map;

@Component
public class McpClient {
    private final WebClient webClient;
    private final String mcpServerUrl;

    public McpClient(WebClient.Builder webClientBuilder,
                    @Value("${mcp.server.url:http://mcp-server:8090}") String mcpServerUrl) {
        this.webClient = webClientBuilder.build();
        this.mcpServerUrl = mcpServerUrl;
    }

    public Mono<String> listTools() {
        return webClient.post()
            .uri(mcpServerUrl + "/mcp/tools/list")
            .retrieve()
            .bodyToMono(String.class)
            .onErrorResume(e -> Mono.just("{\"error\": \"" + e.getMessage() + "\"}"));
    }

    public Mono<String> callTool(String toolName, Map<String, Object> params, String accessToken) {
        Map<String, Object> request = Map.of(
            "jsonrpc", "2.0",
            "method", "tools/" + toolName,
            "params", params,
            "id", System.currentTimeMillis()
        );

        WebClient.RequestHeadersSpec<?> spec = webClient.post()
            .uri(mcpServerUrl + "/mcp/tools/call")
            .bodyValue(request);

        if (accessToken != null && !accessToken.isBlank()) {
            spec = spec.header("Authorization", "Bearer " + accessToken);
        }

        return spec.retrieve()
            .bodyToMono(String.class)
            .onErrorResume(e -> Mono.just("{\"error\": \"" + e.getMessage() + "\"}"));
    }
}
