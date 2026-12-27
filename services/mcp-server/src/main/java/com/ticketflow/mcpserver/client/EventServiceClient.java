package com.ticketflow.mcpserver.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Component
public class EventServiceClient {
    private final WebClient webClient;

    public EventServiceClient(WebClient.Builder webClientBuilder, 
                             @Value("${event.service.url:http://event-service:8080}") String eventServiceUrl) {
        this.webClient = webClientBuilder.clone().baseUrl(eventServiceUrl).build();
    }

    public Mono<String> getPublicEvent(String eventId) {
        return webClient.get()
            .uri("/api/v1/events/{id}", eventId)
            .retrieve()
            .bodyToMono(String.class);
    }

    public Mono<String> searchPublicEvents(String keyword, String location, int page, int size) {
        return webClient.get()
            .uri(uriBuilder -> uriBuilder
                .path("/api/v1/events")
                .queryParam("keyword", keyword)
                .queryParam("city", location)
                .queryParam("page", page)
                .queryParam("size", size)
                .build())
            .retrieve()
            .bodyToMono(String.class);
    }
}
