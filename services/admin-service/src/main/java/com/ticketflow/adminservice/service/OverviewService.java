package com.ticketflow.adminservice.service;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

@Service
public class OverviewService {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final WebClient webClient;
    private final String bookingServiceUrl;
    private final String ticketServiceUrl;
    private final String paymentServiceUrl;

    public OverviewService(
            WebClient.Builder webClientBuilder,
            @Value("${booking.service.url:http://booking-service:8083}") String bookingServiceUrl,
            @Value("${ticket.service.url:http://ticket-service:8086}") String ticketServiceUrl,
            @Value("${payment.service.url:http://payment-service:8085}") String paymentServiceUrl) {
        this.webClient = webClientBuilder.build();
        this.bookingServiceUrl = bookingServiceUrl;
        this.ticketServiceUrl = ticketServiceUrl;
        this.paymentServiceUrl = paymentServiceUrl;
    }

    public Map<String, Object> collect(String bearerToken) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("generatedAt", Instant.now().toString());
        result.put("bookings", fetch(bookingServiceUrl + "/api/v1/admin/bookings/statistics", bearerToken));
        result.put("tickets", fetch(ticketServiceUrl + "/api/v1/admin/tickets/statistics", bearerToken));
        result.put("payments", fetch(paymentServiceUrl + "/api/v1/internal/payments/statistics", null));
        return result;
    }

    private Map<String, Object> fetch(String url, String bearerToken) {
        try {
            var request = webClient.get().uri(url);
            if (bearerToken != null && !bearerToken.isBlank()) {
                request = request.headers(headers -> headers.setBearerAuth(bearerToken));
            }
            Map<String, Object> body = request.retrieve()
                    .bodyToMono(MAP_TYPE)
                    .timeout(Duration.ofSeconds(4))
                    .block();
            if (body == null) {
                return Map.of("available", false);
            }
            Map<String, Object> copy = new LinkedHashMap<>(body);
            copy.put("available", true);
            return copy;
        } catch (Exception ex) {
            return Map.of("available", false, "error", "Service indisponible");
        }
    }
}
