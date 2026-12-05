package org.example.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(args = "--spring.config.location=classpath:/gateway-test.properties")
class GatewayApiApplicationTests {

    @Test
    void contextLoads() {
    }

}
