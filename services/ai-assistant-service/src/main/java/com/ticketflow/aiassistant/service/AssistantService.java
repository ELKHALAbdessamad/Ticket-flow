package com.ticketflow.aiassistant.service;

import com.ticketflow.aiassistant.client.LlmClient;
import com.ticketflow.aiassistant.client.McpClient;
import com.ticketflow.aiassistant.model.Conversation;
import com.ticketflow.aiassistant.model.Message;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class AssistantService {
    private final ConversationService conversationService;
    private final LlmClient llmClient;
    private final McpClient mcpClient;

    public AssistantService(ConversationService conversationService,
                           LlmClient llmClient,
                           McpClient mcpClient) {
        this.conversationService = conversationService;
        this.llmClient = llmClient;
        this.mcpClient = mcpClient;
    }

    public Mono<Message> processMessage(String userId, String conversationId, String userMessage, String accessToken) {
        return Mono.defer(() -> {
            Conversation conversation = conversationService.getConversation(conversationId);
            if (conversation == null) {
                return Mono.error(new IllegalArgumentException("Conversation not found"));
            }

            // Add user message
            Message userMsg = Message.user(userMessage);
            conversationService.addMessage(conversationId, userMsg);

            // Build chat history for LLM
            List<Map<String, String>> history = new ArrayList<>();
            conversation.getMessages().forEach(msg -> 
                history.add(Map.of(
                    "role", msg.role(),
                    "content", msg.content()
                ))
            );

            // Call LLM with context
            return llmClient.chat(history)
                .flatMap(llmResponse -> {
                    Message assistantMsg = Message.assistant(llmResponse);
                    conversationService.addMessage(conversationId, assistantMsg);
                    return Mono.just(assistantMsg);
                })
                .onErrorResume(e -> {
                    Message errorMsg = Message.assistant("Error: " + e.getMessage());
                    conversationService.addMessage(conversationId, errorMsg);
                    return Mono.just(errorMsg);
                });
        });
    }

    public Mono<Conversation> startNewConversation(String userId) {
        return Mono.just(conversationService.createConversation(userId));
    }

    public Mono<Conversation> getConversationHistory(String conversationId) {
        return Mono.just(conversationService.getConversation(conversationId));
    }

    public Mono<Void> resetConversation(String conversationId) {
        return Mono.fromRunnable(() -> conversationService.resetConversation(conversationId));
    }
}
