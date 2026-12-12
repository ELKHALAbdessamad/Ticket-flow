package com.ticketflow.aiassistant;

import com.ticketflow.aiassistant.service.AssistantService;
import com.ticketflow.aiassistant.service.ConversationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class AiAssistantApplicationTests {
    
    @Autowired
    private ConversationService conversationService;
    
    @Autowired
    private AssistantService assistantService;

    @Test
    void contextLoads() {
        assertThat(conversationService).isNotNull();
        assertThat(assistantService).isNotNull();
    }

    @Test
    void canCreateConversation() {
        var conversation = conversationService.createConversation("user123");
        assertThat(conversation).isNotNull();
        assertThat(conversation.getId()).isNotBlank();
        assertThat(conversation.getUserId()).isEqualTo("user123");
        assertThat(conversation.getMessages()).isEmpty();
    }

    @Test
    void canGetConversation() {
        var conversation = conversationService.createConversation("user456");
        var retrieved = conversationService.getConversation(conversation.getId());
        assertThat(retrieved).isNotNull();
        assertThat(retrieved.getId()).isEqualTo(conversation.getId());
    }

    @Test
    void canResetConversation() {
        var conversation = conversationService.createConversation("user789");
        conversationService.addMessage(conversation.getId(), com.ticketflow.aiassistant.model.Message.user("hello"));
        assertThat(conversation.getMessages()).hasSize(1);
        conversationService.resetConversation(conversation.getId());
        assertThat(conversation.getMessages()).isEmpty();
    }
}
