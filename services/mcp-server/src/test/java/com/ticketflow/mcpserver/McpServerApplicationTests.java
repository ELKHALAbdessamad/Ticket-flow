package com.ticketflow.mcpserver;

import com.ticketflow.mcpserver.service.ToolService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class McpServerApplicationTests {
    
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
}
