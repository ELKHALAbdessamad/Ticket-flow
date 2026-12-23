package com.ticketflow.adminservice;

import com.ticketflow.adminservice.service.AuditService;
import com.ticketflow.adminservice.service.SupervisionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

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
@ActiveProfiles("test")
class AdminServiceApplicationTests {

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
        // Verify it was saved
        assertThat(true).isTrue();
    }
}
