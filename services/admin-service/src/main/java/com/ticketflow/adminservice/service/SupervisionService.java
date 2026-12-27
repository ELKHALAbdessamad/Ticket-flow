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
    private final String customerServiceUrl;
    private final String paymentServiceUrl;
    private final String ticketServiceUrl;
    private final String notificationServiceUrl;
    private final String mcpServerUrl;
    private final String aiAssistantUrl;
    private final ConcurrentHashMap<String, ServiceHealth> healthCache = new ConcurrentHashMap<>();

    public SupervisionService(WebClient.Builder webClientBuilder,
                             @Value("${event.service.url:http://event-service:8082}") String eventServiceUrl,
                             @Value("${booking.service.url:http://booking-service:8083}") String bookingServiceUrl,
                             @Value("${customer.service.url:http://customer-service:8084}") String customerServiceUrl,
                             @Value("${payment.service.url:http://payment-service:8085}") String paymentServiceUrl,
                             @Value("${ticket.service.url:http://ticket-service:8086}") String ticketServiceUrl,
                             @Value("${notification.service.url:http://notification-service:8087}") String notificationServiceUrl,
                             @Value("${mcp.server.url:http://mcp-server:8090}") String mcpServerUrl,
                             @Value("${ai.assistant.url:http://ai-assistant-service:8091}") String aiAssistantUrl) {
        this.webClient = webClientBuilder.build();
        this.eventServiceUrl = eventServiceUrl;
        this.bookingServiceUrl = bookingServiceUrl;
        this.customerServiceUrl = customerServiceUrl;
        this.paymentServiceUrl = paymentServiceUrl;
        this.ticketServiceUrl = ticketServiceUrl;
        this.notificationServiceUrl = notificationServiceUrl;
        this.mcpServerUrl = mcpServerUrl;
        this.aiAssistantUrl = aiAssistantUrl;
    }

    public List<ServiceHealth> checkAllServices() {
        List<ServiceHealth> services = Arrays.asList(
            checkService("Event Service", eventServiceUrl),
            checkService("Booking Service", bookingServiceUrl),
            checkService("Customer Service", customerServiceUrl),
            checkService("Payment Service", paymentServiceUrl),
            checkService("Ticket Service", ticketServiceUrl),
            checkService("Notification Service", notificationServiceUrl),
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
        } catch (Exception e) {
            return new ServiceHealth(name, "DOWN", LocalDateTime.now(), e.getMessage());
        }
    }

    public List<ServiceHealth> getCachedHealth() {
        return healthCache.values().stream().toList();
    }
}
