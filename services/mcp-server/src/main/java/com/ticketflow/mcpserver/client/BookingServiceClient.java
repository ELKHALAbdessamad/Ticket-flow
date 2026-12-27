package com.ticketflow.mcpserver.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Component
public class BookingServiceClient {
    private final WebClient webClient;

    public BookingServiceClient(WebClient.Builder webClientBuilder,
                               @Value("${booking.service.url:http://booking-service:8080}") String bookingServiceUrl) {
        this.webClient = webClientBuilder.clone().baseUrl(bookingServiceUrl).build();
    }

    public Mono<String> getMyBookings(String accessToken, int page, int size) {
        return webClient.get()
            .uri(uriBuilder -> uriBuilder
                .path("/api/v1/bookings/customer/me")
                .queryParam("page", page)
                .queryParam("size", size)
                .build())
            .header("Authorization", "Bearer " + accessToken)
            .retrieve()
            .bodyToMono(String.class);
    }

    public Mono<String> getBookingStatus(String bookingId, String accessToken) {
        return webClient.get()
            .uri("/api/v1/bookings/customer/me/{id}", bookingId)
            .header("Authorization", "Bearer " + accessToken)
            .retrieve()
            .bodyToMono(String.class);
    }
}
