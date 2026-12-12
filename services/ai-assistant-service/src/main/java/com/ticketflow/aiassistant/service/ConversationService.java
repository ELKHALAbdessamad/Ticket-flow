package com.ticketflow.aiassistant.service;

import com.ticketflow.aiassistant.model.Conversation;
import com.ticketflow.aiassistant.model.Message;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ConversationService {
    private final Map<String, Conversation> conversations = new ConcurrentHashMap<>();

    public Conversation createConversation(String userId) {
        Conversation conversation = new Conversation(userId);
        conversations.put(conversation.getId(), conversation);
        return conversation;
    }

    public Conversation getConversation(String conversationId) {
        return conversations.get(conversationId);
    }

    public void addMessage(String conversationId, Message message) {
        Conversation conversation = conversations.get(conversationId);
        if (conversation != null) {
            conversation.addMessage(message);
        }
    }

    public void resetConversation(String conversationId) {
        Conversation conversation = conversations.get(conversationId);
        if (conversation != null) {
            conversation.reset();
        }
    }

    public void deleteConversation(String conversationId) {
        conversations.remove(conversationId);
    }
}
