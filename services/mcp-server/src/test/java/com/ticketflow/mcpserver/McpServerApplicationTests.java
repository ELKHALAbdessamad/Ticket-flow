package com.ticketflow.mcpserver;

import com.ticketflow.mcpserver.config.McpHttpController;
import com.ticketflow.mcpserver.service.ToolService;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class McpServerApplicationTests {

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Autowired
    private ToolService toolService;

    @Test
    void contextLoads() {
        assertThat(toolService).isNotNull();
    }

    @Test
    void allToolsAreDiscoverable() {
        var tools = toolService.getAllTools();
        assertThat(tools).hasSize(4);
        assertThat(tools.stream().map(t -> t.name())).contains(
            "search_public_events",
            "get_public_event",
            "get_my_bookings",
            "get_booking_status"
        );
    }

    @Test
    void toolDefinitionsHaveValidSchema() {
        var tools = toolService.getAllTools();
        tools.forEach(tool -> {
            assertThat(tool.name()).isNotBlank();
            assertThat(tool.description()).isNotBlank();
            assertThat(tool.inputSchema()).containsKey("type");
            assertThat(tool.inputSchema()).containsKey("properties");
        });
    }

    @Test
    void getToolByNameWorks() {
        var tool = toolService.getToolByName("search_public_events");
        assertThat(tool).isNotNull();
        assertThat(tool.name()).isEqualTo("search_public_events");
    }

    @Test
    void getToolByNameReturnsNullForUnknownTool() {
        var tool = toolService.getToolByName("unknown_tool");
        assertThat(tool).isNull();
    }

    @Autowired
    private McpHttpController transport;

    @Test
    void negotiatesMcpAndRejectsBrowserOrigins() {
        var request = Map.<String, Object>of("jsonrpc", "2.0", "id", 1, "method", "initialize");
        var response = transport.request(request, null, null, null).block();
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getBody()).containsEntry("id", 1);
        assertThat(response.getBody().get("result")).isInstanceOf(Map.class);
        assertThat(transport.request(request, "https://untrusted.example", null, null)
                .block().getStatusCode().value()).isEqualTo(403);
    }

    @Test
    void rejectsToolArgumentsOutsideItsSchema() {
        var request = Map.<String, Object>of("jsonrpc", "2.0", "id", 2, "method", "tools/call",
                "params", Map.of("name", "get_my_bookings", "arguments", Map.of("customerId", 42)));
        var response = transport.request(request, null, "2025-11-25", null).block();
        assertThat(response.getBody()).containsKey("error").doesNotContainKey("result");
    }
}
