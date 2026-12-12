package com.ticketflow.aiassistant.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;

@Component
public class LlmClient {
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final String llmApiKey;
    private final String llmProvider;
    private final String llmApiUrl;

    public LlmClient(@Value("${llm.api.key:}") String llmApiKey,
                    @Value("${llm.provider:openai}") String llmProvider,
                    @Value("${llm.api.url:}") String llmApiUrl) {
        this.llmApiKey = llmApiKey;
        this.llmProvider = llmProvider;
        this.llmApiUrl = llmApiUrl;
    }

    public Mono<String> chat(List<Map<String, String>> messages) {
        if (llmApiKey == null || llmApiKey.isBlank()) {
            return Mono.error(new IllegalStateException("LLM API key not configured"));
        }

        return switch (llmProvider.toLowerCase()) {
            case "openai" -> callOpenAi(messages);
            case "anthropic" -> callAnthropic(messages);
            default -> Mono.error(new IllegalArgumentException("Unsupported LLM provider: " + llmProvider));
        };
    }

    private Mono<String> callOpenAi(List<Map<String, String>> messages) {
        Map<String, Object> request = Map.of(
            "model", "gpt-4o",
            "messages", messages,
            "max_tokens", 1024,
            "temperature", 0.7
        );

        return Mono.just(request)
            .flatMap(req -> callApi("https://api.openai.com/v1/chat/completions", req, "OpenAI"));
    }

    private Mono<String> callAnthropic(List<Map<String, String>> messages) {
        Map<String, Object> request = Map.of(
            "model", "claude-opus-4-1",
            "max_tokens", 1024,
            "messages", messages
        );

        return Mono.just(request)
            .flatMap(req -> callApi("https://api.anthropic.com/v1/messages", req, "Anthropic"));
    }

    private Mono<String> callApi(String url, Map<String, Object> request, String provider) {
        // Placeholder for actual HTTP call
        // In real implementation, would use WebClient
        return Mono.just("Mock response from " + provider);
    }
}
