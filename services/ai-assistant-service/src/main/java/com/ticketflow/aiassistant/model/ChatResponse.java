package com.ticketflow.aiassistant.model;

import java.util.List;

public record ChatResponse(
    String conversationId,
    Message message,
    List<Message> history
) {}
