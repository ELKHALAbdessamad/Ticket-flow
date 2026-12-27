package com.ticketflow.eventservice.config;

import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}")
    private String issuerUri;

    @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri:}")
    private String jwkSetUri;

    /**
     * Configure JWT decoder avec l'issuer Keycloak
     */
    @Bean
    public JwtDecoder jwtDecoder() {
        NimbusJwtDecoder decoder = jwkSetUri.isBlank()
                ? NimbusJwtDecoder.withIssuerLocation(issuerUri).build()
                : NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(issuerUri));
        return decoder;
    }

    /**
     * Convertir les rôles Keycloak (realm_access.roles) en authorities Spring (ROLE_*)
     */
    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        
        // Lire les rôles depuis realm_access.roles
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
            if (realm == null || !(realm.get("roles") instanceof Collection<?> realmRoles)) {
                return java.util.List.of();
            }
            
            // Convertir en ROLE_* format
            return realmRoles.stream()
                    .filter(String.class::isInstance)
                    .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                    .collect(Collectors.toList());
        });
        
        // Principal claim = sub (user ID depuis JWT)
        converter.setPrincipalClaimName("sub");
        return converter;
    }

    /**
     * Configuration de sécurité HTTP avec OAuth2 Resource Server
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            // CORS
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            
            // CSRF disabled pour API stateless
            .csrf(csrf -> csrf.disable())
            
            // OAuth2 Resource Server JWT
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
            )
            
            // Autorisations par endpoint
            .authorizeHttpRequests(authz -> authz
                // Public reads
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/categories").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/categories/**").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/venues").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/venues/**").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/ticket-type-templates").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/ticket-type-templates/**").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/events").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/events/organizer/me").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/ticket-tiers/{id}").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/events/**").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/management/events/**").authenticated()
                .requestMatchers("/api/v1/management/**").authenticated()
                .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/v1/internal/events/**").authenticated()
                
                // Admin endpoints
                .requestMatchers("/api/v1/admin/users", "/api/v1/admin/users/**").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/categories").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/v1/categories/**").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/categories/**").hasRole("ADMIN")
                
                .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/venues").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/v1/venues/**").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/venues/**").hasRole("ADMIN")
                
                .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/ticket-type-templates").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/v1/ticket-type-templates/**").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/ticket-type-templates/**").hasRole("ADMIN")
                .requestMatchers("/api/v1/admin/**", "/api/v1/test/**").hasRole("ADMIN")
                
                // Organizer endpoints
                .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/v1/events").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.PUT, "/api/v1/events/**").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.DELETE, "/api/v1/events/**").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.PATCH, "/api/v1/events/*/publish").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.PATCH, "/api/v1/events/*/close").hasRole("ORGANIZER")
                .requestMatchers(org.springframework.http.HttpMethod.PATCH, "/api/v1/events/*/cancel").hasRole("ORGANIZER")
                
                // Swagger/Actuator
                .requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/swagger-resources/**").permitAll()
                .requestMatchers("/actuator/**").permitAll()
                
                // Tout le reste
                .anyRequest().authenticated()
            )
            
            // Exception handling
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(401);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"error\":\"Unauthorized\"}");
                })
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(403);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"error\":\"Forbidden\"}");
                })
            );

        return http.build();
    }

    /**
     * Configuration CORS
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(java.util.List.of(
            "http://localhost:4200",
            "http://localhost:4300",
            "http://localhost:3000"
        ));
        configuration.setAllowedMethods(java.util.List.of("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        configuration.setAllowedHeaders(java.util.List.of("*"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
