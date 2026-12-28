package com.ticketflow.ticketservice.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class TicketCustomerSecurity {
    @Bean
    SecurityFilterChain customerTicketSecurity(HttpSecurity http) throws Exception {
        return http.securityMatcher(
                        "/api/v1/tickets/customer/me",
                        "/api/v1/tickets/customer/me/**",
                        "/api/v1/tickets/*/validate",
                        "/api/v1/entries/**",
                        "/api/v1/support/**",
                        "/api/v1/admin/**")
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(requests -> requests.anyRequest().authenticated())
                .sessionManagement(sessions -> sessions.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .oauth2ResourceServer(oauth -> oauth.jwt(Customizer.withDefaults()))
                .build();
    }
}
