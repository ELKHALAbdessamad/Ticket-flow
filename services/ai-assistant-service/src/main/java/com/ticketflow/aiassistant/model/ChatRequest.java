package com.ticketflow.aiassistant.model;

public record ChatRequest(
    String conversationId,
    String message
) {}
