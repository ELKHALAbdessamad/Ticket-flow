package com.ticketflow.ticketservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.Contact;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI ticketServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Ticket Service API")
                        .description("Microservice for ticket generation, validation and QR code management")
                        .version("1.0.0")
                        .contact(new Contact()
                                .name("TicketFlow Team")
                                .email("support@ticketflow.com")));
    }
}
