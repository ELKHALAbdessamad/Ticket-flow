package com.ticketflow.adminservice.service;

import com.ticketflow.adminservice.model.ServiceHealth;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeoutException;

@Service
public class SupervisionService {
    private final WebClient webClient;
    private final String eventServiceUrl;
    private final String bookingServiceUrl;
    private final String mcpServerUrl;
    private final String aiAssistantUrl;
    private final ConcurrentHashMap<String, ServiceHealth> healthCache = new ConcurrentHashMap<>();

    public SupervisionService(WebClient.Builder webClientBuilder,
                             @Value("${event.service.url:http://event-service:8080}") String eventServiceUrl,
                             @Value("${booking.service.url:http://booking-service:8080}") String bookingServiceUrl,
                             @Value("${mcp.server.url:http://mcp-server:8090}") String mcpServerUrl,
                             @Value("${ai.assistant.url:http://ai-assistant-service:8091}") String aiAssistantUrl) {
        this.webClient = webClientBuilder.build();
        this.eventServiceUrl = eventServiceUrl;
        this.bookingServiceUrl = bookingServiceUrl;
        this.mcpServerUrl = mcpServerUrl;
        this.aiAssistantUrl = aiAssistantUrl;
    }

    public List<ServiceHealth> checkAllServices() {
        List<ServiceHealth> services = Arrays.asList(
            checkService("Event Service", eventServiceUrl),
            checkService("Booking Service", bookingServiceUrl),
            checkService("MCP Server", mcpServerUrl),
            checkService("AI Assistant", aiAssistantUrl)
        );
        services.forEach(s -> healthCache.put(s.name(), s));
        return services;
    }

    private ServiceHealth checkService(String name, String baseUrl) {
        try {
            String health = webClient.get()
                .uri(baseUrl + "/actuator/health")
                .retrieve()
                .bodyToMono(String.class)
                .timeout(java.time.Duration.ofSeconds(5))
                .block();

            String status = health != null && health.contains("UP") ? "UP" : "DOWN";
            return new ServiceHealth(name, status, LocalDateTime.now(), health);
        } catch (TimeoutException | Exception e) {
            return new ServiceHealth(name, "DOWN", LocalDateTime.now(), e.getMessage());
        }
    }

    public List<ServiceHealth> getCachedHealth() {
        return healthCache.values().stream().toList();
    }
}
