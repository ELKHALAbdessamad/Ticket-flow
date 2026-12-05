package com.ticketflow.customerservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class OpenApiConfig {

    @Bean
    OpenAPI customerApi() {
        return new OpenAPI().info(new Info()
                .title("TicketFlow Customer API")
                .description("Profils clients, préférences et historique des réservations")
                .version("v1"));
    }
}
