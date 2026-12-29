package com.ticketflow.eventservice.service;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrganizerIdentity {
    private final CustomerServiceClient customers;

    public OrganizerIdentity(CustomerServiceClient customers) {
        this.customers = customers;
    }

    public Long requireId(Principal principal) {
        if (!(principal instanceof JwtAuthenticationToken authentication)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var token = authentication.getToken();
        String email = token.getClaimAsString("email");
        if (email == null || email.isBlank() || !Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Verified email required");
        }
        return customers.getByEmail(email).id();
    }
}
