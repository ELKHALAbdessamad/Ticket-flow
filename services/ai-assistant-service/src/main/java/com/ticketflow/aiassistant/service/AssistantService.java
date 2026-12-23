package com.ticketflow.aiassistant.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ticketflow.aiassistant.client.LlmClient;
import com.ticketflow.aiassistant.client.McpClient;
import com.ticketflow.aiassistant.model.Conversation;
import com.ticketflow.aiassistant.model.Message;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class AssistantService {
    private final ObjectMapper mapper = new ObjectMapper();
    private final ConversationService conversationService;
    private final LlmClient llmClient;
    private final McpClient mcpClient;

    public AssistantService(ConversationService conversationService, LlmClient llmClient, McpClient mcpClient) {
        this.conversationService = conversationService;
        this.llmClient = llmClient;
        this.mcpClient = mcpClient;
    }

    public Mono<Message> processMessage(String userId, String conversationId, String userMessage, String accessToken) {
        return getConversationHistory(userId, conversationId).flatMap(conversation -> {
            if (userMessage == null || userMessage.isBlank() || userMessage.length() > 1000) {
                return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message invalide"));
            }
            conversation.addMessage(Message.user(userMessage));
            String query = userMessage.toLowerCase(Locale.ROOT);
            boolean personal = query.contains("mes réservations") || query.contains("my bookings");
            Mono<String> reply = personal
                    ? mcpClient.callTool("get_my_bookings", Map.of("size", 5), accessToken)
                        .flatMap(this::readResult).map(this::formatBookings)
                    : publicEvents(userMessage, accessToken);
            return reply.onErrorReturn("Les données TicketFlow sont temporairement indisponibles.")
                    .map(answer -> {
                        Message message = Message.assistant(answer);
                        conversation.addMessage(message);
                        return message;
                    });
        });
    }

    private Mono<String> publicEvents(String question, String accessToken) {
        return llmClient.chat(List.of(
                Map.of("role", "system", "content", "Extrais un seul mot-clé de recherche du catalogue. "
                        + "Réponds uniquement avec ce mot, ou par - si aucun mot-clé précis n'est donné."),
                Map.of("role", "user", "content", question)))
                .map(String::strip)
                .filter(keyword -> keyword.matches("[\\p{L}\\p{N}-]{1,60}"))
                .onErrorResume(error -> Mono.empty())
                .defaultIfEmpty("-")
                .flatMap(keyword -> mcpClient.callTool("search_public_events",
                        Map.of("keyword", "-".equals(keyword) ? "" : keyword, "size", 5), accessToken))
                .flatMap(this::readResult)
                .map(this::formatEvents);
    }

    private Mono<JsonNode> readResult(String payload) {
        return Mono.fromCallable(() -> {
            JsonNode result = mapper.readTree(payload).path("result").path("structuredContent");
            if (result.isTextual()) {
                result = mapper.readTree(result.asText());
            }
            if (!result.path("content").isArray()) {
                throw new IllegalStateException("Réponse métier invalide");
            }
            return result.path("content");
        });
    }

    private String formatEvents(JsonNode events) {
        List<String> lines = new ArrayList<>();
        for (JsonNode event : events) {
            String title = event.path("title").asText();
            if (!title.isBlank()) {
                lines.add("• " + title + " — " + event.path("startDateTime").asText()
                        + " — " + event.path("venue").path("city").asText());
            }
        }
        return lines.isEmpty() ? "Aucun événement publié ne correspond à la recherche."
                : "Événements publiés\n" + String.join("\n", lines);
    }

    private String formatBookings(JsonNode bookings) {
        List<String> lines = new ArrayList<>();
        for (JsonNode booking : bookings) {
            lines.add("• " + booking.path("bookingReference").asText() + " — " + booking.path("status").asText());
        }
        return lines.isEmpty() ? "Vous n'avez aucune réservation."
                : "Vos réservations\n" + String.join("\n", lines);
    }

    public Mono<Conversation> startNewConversation(String userId) {
        return Mono.fromSupplier(() -> conversationService.createConversation(userId));
    }

    public Mono<Conversation> getConversationHistory(String userId, String conversationId) {
        return Mono.fromSupplier(() -> conversationService.getConversation(conversationId))
                .filter(conversation -> conversation.getUserId().equals(userId))
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }

    public Mono<Void> resetConversation(String userId, String conversationId) {
        return getConversationHistory(userId, conversationId).doOnNext(Conversation::reset).then();
    }
}
