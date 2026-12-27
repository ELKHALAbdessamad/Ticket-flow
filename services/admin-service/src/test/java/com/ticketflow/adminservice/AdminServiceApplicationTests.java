package com.ticketflow.adminservice;

import com.ticketflow.adminservice.service.AuditService;
import com.ticketflow.adminservice.service.SupervisionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Map;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:admin-test;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "eureka.client.enabled=false",
        "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=http://127.0.0.1:8180/realms/ticketflow/protocol/openid-connect/certs"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminServiceApplicationTests {
    @Autowired MockMvc mockMvc;
    @MockitoBean JwtDecoder jwtDecoder;

    @Autowired
    private AuditService auditService;
    
    @Autowired
    private SupervisionService supervisionService;

    @Test
    void contextLoads() {
        assertThat(auditService).isNotNull();
        assertThat(supervisionService).isNotNull();
    }

    @Test
    void canLogAuditAction() {
        var log = auditService.logAction("CREATE", "EVENT", "123", "Test Event", "admin@test.com");
        assertThat(log).isNotNull();
        assertThat(log.getAction()).isEqualTo("CREATE");
        assertThat(log.getResource()).isEqualTo("EVENT");
        assertThat(log.getStatus()).isEqualTo("SUCCESS");
    }

    @Test
    void canLogFailureAction() {
        auditService.logFailure("DELETE", "USER", "456", "Test User", "admin@test.com", "User not found");
        assertThat(auditService.filterByStatus("FAILURE", PageRequest.of(0, 10)).getContent()).anySatisfy(log -> assertThat(log.getResourceId()).isEqualTo("456"));
    }

    @Test
    void protectsAuditWithTheKeycloakRealmRole() throws Exception {
        when(jwtDecoder.decode("audit-admin")).thenReturn(jwt("audit-admin", "ADMIN"));
        when(jwtDecoder.decode("audit-organizer")).thenReturn(jwt("audit-organizer", "ORGANIZER"));

        mockMvc.perform(get("/api/v1/admin/audit-logs"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/audit-logs").header("Authorization", "Bearer audit-organizer"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/audit-logs").header("Authorization", "Bearer audit-admin"))
                .andExpect(status().isOk());
    }

    private Jwt jwt(String subject, String role) {
        return Jwt.withTokenValue(subject).header("alg", "RS256").subject(subject)
                .claim("realm_access", Map.of("roles", List.of(role))).build();
    }

}
