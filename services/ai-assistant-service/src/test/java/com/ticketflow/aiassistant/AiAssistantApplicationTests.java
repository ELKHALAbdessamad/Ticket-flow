package com.ticketflow.aiassistant;

import com.ticketflow.aiassistant.service.AssistantService;
import com.ticketflow.aiassistant.service.ConversationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class AiAssistantApplicationTests {

    @MockitoBean
    private JwtDecoder jwtDecoder;
    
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

    @Test
    void ragAnswersEventDatesQueryInFrench() {
        var mcp = org.mockito.Mockito.mock(com.ticketflow.aiassistant.client.McpClient.class);
        var llm = org.mockito.Mockito.mock(com.ticketflow.aiassistant.client.LlmClient.class);
        org.mockito.Mockito.when(llm.isConfigured()).thenReturn(false);
        String payload = """
                {"result":{"structuredContent":{"content":[
                  {"id":2,"title":"[TF-DEMO] Jazz au crépuscule","startDateTime":"2027-02-06T18:00:00Z","venue":{"name":"Salle 01","city":"Rabat","capacity":160},"ticketTiers":[{"name":"Normal","price":100,"quantity":50}]},
                  {"id":4,"title":"[TF-DEMO] Finale de futsal","startDateTime":"2027-02-07T18:00:00Z","venue":{"name":"Salle 02","city":"Rabat","capacity":200},"ticketTiers":[{"name":"Normal","price":50,"quantity":80}]}
                ]}}}
                """;
        org.mockito.Mockito.when(mcp.callTool(org.mockito.ArgumentMatchers.eq("search_public_events"), org.mockito.ArgumentMatchers.anyMap(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(reactor.core.publisher.Mono.just(payload));
        var ragService = new AssistantService(conversationService, llm, mcp);
        var conv = ragService.startNewConversation("u-rag").block();
        var msg = ragService.processMessage("u-rag", conv.getId(), "donne mois les date des evenement", "tok").block();
        assertThat(msg.content()).contains("Jazz au crépuscule").contains("Finale de futsal").contains("/events/2").contains("/events/4").contains("/agenda");
    }
}
