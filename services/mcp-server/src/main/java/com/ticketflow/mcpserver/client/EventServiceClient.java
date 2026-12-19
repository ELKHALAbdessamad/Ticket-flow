package com.ticketflow.mcpserver.client;

import com.ticketflow.mcpserver.model.PublicEventDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Component
public class EventServiceClient {
    private final WebClient webClient;
    private final String eventServiceUrl;

    public EventServiceClient(WebClient.Builder webClientBuilder, 
                             @Value("${event.service.url:http://event-service:8080}") String eventServiceUrl) {
        this.webClient = webClientBuilder.clone().baseUrl(eventServiceUrl).build();
        this.eventServiceUrl = eventServiceUrl;
    }

    public Mono<PublicEventDto> getPublicEvent(String eventId) {
        return webClient.get()
            .uri(eventServiceUrl + "/api/events/public/" + eventId)
            .retrieve()
            .bodyToMono(PublicEventDto.class);
    }

    public Mono<String> searchPublicEvents(String keyword, String location, int page, int size) {
        return webClient.get()
            .uri(uriBuilder -> uriBuilder
                .path(eventServiceUrl + "/api/events/public/search")
                .queryParam("keyword", keyword)
                .queryParam("location", location)
                .queryParam("page", page)
                .queryParam("size", size)
                .build())
            .retrieve()
            .bodyToMono(String.class);
    }
}
