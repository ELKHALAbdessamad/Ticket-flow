package com.ticketflow.aiassistant.controller;

import com.ticketflow.aiassistant.model.ChatRequest;
import com.ticketflow.aiassistant.model.ChatResponse;
import com.ticketflow.aiassistant.model.Conversation;
import com.ticketflow.aiassistant.service.AssistantService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/api/assistant")
@CrossOrigin(origins = "*")
public class ChatController {
    private final AssistantService assistantService;

    public ChatController(AssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/conversations")
    public Mono<ResponseEntity<Conversation>> createConversation(Authentication auth) {
        String userId = extractUserId(auth);
        return assistantService.startNewConversation(userId)
            .map(ResponseEntity::ok);
    }

    @PostMapping("/conversations/{conversationId}/messages")
    public Mono<ResponseEntity<ChatResponse>> sendMessage(
            @PathVariable String conversationId,
            @RequestBody ChatRequest request,
            Authentication auth) {
        
        String userId = extractUserId(auth);
        String accessToken = extractAccessToken(auth);

        return assistantService.processMessage(userId, conversationId, request.message(), accessToken)
            .flatMap(message -> {
                Conversation conversation = assistantService.getConversationHistory(conversationId).block();
                ChatResponse response = new ChatResponse(conversationId, message, conversation.getMessages());
                return Mono.just(ResponseEntity.ok(response));
            })
            .onErrorResume(e -> Mono.just(ResponseEntity.badRequest().build()));
    }

    @GetMapping("/conversations/{conversationId}")
    public Mono<ResponseEntity<Conversation>> getConversation(
            @PathVariable String conversationId) {
        return assistantService.getConversationHistory(conversationId)
            .map(ResponseEntity::ok)
            .onErrorResume(e -> Mono.just(ResponseEntity.notFound().build()));
    }

    @PostMapping("/conversations/{conversationId}/reset")
    public Mono<ResponseEntity<Void>> resetConversation(
            @PathVariable String conversationId) {
        return assistantService.resetConversation(conversationId)
            .then(Mono.just(ResponseEntity.ok().<Void>build()));
    }

    private String extractUserId(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof Jwt) {
            Jwt jwt = (Jwt) auth.getPrincipal();
            return jwt.getClaimAsString("sub");
        }
        return "anonymous";
    }

    private String extractAccessToken(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof Jwt) {
            Jwt jwt = (Jwt) auth.getPrincipal();
            return jwt.getTokenValue();
        }
        return null;
    }
}
