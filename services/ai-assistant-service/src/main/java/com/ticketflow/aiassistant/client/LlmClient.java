package com.ticketflow.aiassistant.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Component
public class LlmClient {
    private final ObjectMapper mapper = new ObjectMapper();
    private final WebClient client;
    private final String apiKey;
    private final String provider;
    private final String apiUrl;
    private final String model;

    public LlmClient(WebClient.Builder builder,
                     @Value("${llm.api.key:}") String apiKey,
                     @Value("${llm.provider:openai}") String provider,
                     @Value("${llm.api.url:}") String apiUrl,
                     @Value("${llm.model:}") String model) {
        this.client = builder.build();
        this.apiKey = apiKey;
        this.provider = provider.toLowerCase(Locale.ROOT);
        this.apiUrl = apiUrl;
        this.model = model;
    }

    public boolean isConfigured() {
        if ("ollama".equals(provider)) {
            return true;
        }
        return apiKey != null && !apiKey.isBlank();
    }

    public String getProvider() {
        return provider;
    }

    public Mono<String> chat(List<Map<String, String>> messages) {
        if (!isConfigured()) {
            return Mono.error(new IllegalStateException("LLM not configured"));
        }
        return switch (provider) {
            case "openai" -> openAi(messages);
            case "anthropic" -> anthropic(messages);
            case "gemini" -> gemini(messages);
            case "ollama" -> ollama(messages);
            default -> Mono.error(new IllegalArgumentException("Unsupported LLM provider: " + provider));
        };
    }

    private Mono<String> openAi(List<Map<String, String>> messages) {
        return send(client.post()
                .uri(apiUrl.isBlank() ? "https://api.openai.com/v1/chat/completions" : apiUrl)
                .headers(headers -> headers.setBearerAuth(apiKey)),
                Map.of("model", model.isBlank() ? "gpt-4o-mini" : model, "messages", messages,
                        "max_completion_tokens", 512))
                .map(json -> json.path("choices").path(0).path("message").path("content").asText())
                .filter(text -> !text.isBlank())
                .switchIfEmpty(Mono.error(new IllegalStateException("Empty LLM response")));
    }

    private Mono<String> anthropic(List<Map<String, String>> messages) {
        String system = messages.stream()
                .filter(message -> "system".equals(message.get("role")))
                .map(message -> message.get("content"))
                .collect(Collectors.joining("\n"));
        List<Map<String, String>> dialogue = messages.stream()
                .filter(message -> !"system".equals(message.get("role")))
                .toList();
        return send(client.post()
                .uri(apiUrl.isBlank() ? "https://api.anthropic.com/v1/messages" : apiUrl)
                .header("x-api-key", apiKey)
                .header("anthropic-version", "2023-06-01"),
                Map.of("model", model.isBlank() ? "claude-sonnet-4-6" : model,
                        "system", system, "messages", dialogue, "max_tokens", 512))
                .map(json -> json.path("content").path(0).path("text").asText())
                .filter(text -> !text.isBlank())
                .switchIfEmpty(Mono.error(new IllegalStateException("Empty LLM response")));
    }

    private Mono<String> gemini(List<Map<String, String>> messages) {
        String effectiveModel = model.isBlank() ? "gemini-2.0-flash" : model;
        String endpoint = apiUrl.isBlank()
                ? "https://generativelanguage.googleapis.com/v1beta/models/" + effectiveModel + ":generateContent?key=" + apiKey
                : apiUrl;
        String prompt = messages.stream()
                .map(message -> message.getOrDefault("content", ""))
                .filter(text -> !text.isBlank())
                .collect(Collectors.joining("\n\n"));
        return send(client.post().uri(endpoint),
                Map.of("contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))))
                .map(json -> json.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText())
                .filter(text -> !text.isBlank())
                .switchIfEmpty(Mono.error(new IllegalStateException("Empty Gemini response")));
    }

    private Mono<String> ollama(List<Map<String, String>> messages) {
        String endpoint = apiUrl.isBlank() ? "http://host.docker.internal:11434/api/chat" : apiUrl;
        String effectiveModel = model.isBlank() ? "llama3.2" : model;
        return send(client.post().uri(endpoint),
                Map.of(
                        "model", effectiveModel,
                        "messages", messages,
                        "stream", false,
                        "keep_alive", "15m",
                        "options", Map.of("num_predict", 140, "temperature", 0.2)
                ),
                Duration.ofSeconds(60))
                .map(json -> json.path("message").path("content").asText())
                .filter(text -> !text.isBlank())
                .switchIfEmpty(Mono.error(new IllegalStateException("Empty Ollama response")));
    }

    private Mono<JsonNode> send(WebClient.RequestBodySpec request, Map<String, Object> body) {
        return send(request, body, Duration.ofSeconds(20));
    }

    private Mono<JsonNode> send(WebClient.RequestBodySpec request, Map<String, Object> body, Duration timeout) {
        return request.contentType(MediaType.APPLICATION_JSON)
                .bodyValue(body)
                .retrieve()
                .bodyToMono(String.class)
                .timeout(timeout)
                .flatMap(response -> Mono.fromCallable(() -> mapper.readTree(response)));
    }
}
