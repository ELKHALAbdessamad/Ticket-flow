package com.ticketflow.aiassistant.model;

import java.time.LocalDateTime;

public record Message(
    String id,
    String role,
    String content,
    LocalDateTime timestamp
) {
    public static Message user(String content) {
        return new Message(java.util.UUID.randomUUID().toString(), "user", content, LocalDateTime.now());
    }

    public static Message assistant(String content) {
        return new Message(java.util.UUID.randomUUID().toString(), "assistant", content, LocalDateTime.now());
    }
}
