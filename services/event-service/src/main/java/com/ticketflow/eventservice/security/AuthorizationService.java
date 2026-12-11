package com.ticketflow.eventservice.security;

import com.ticketflow.eventservice.exceptions.BusinessException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AuthorizationService {

    /**
     * Extract the current principal (user/organizer) ID from JWT claims or authentication principal.
     * Assumes the principal is a custom UserDetails or JWT claims object with a name representing the ID.
     * For development/testing, if no authentication is present, returns a default test user ID (1L).
     */
    public Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        
        // For testing/development, allow anonymous with default ID
        if (auth == null || !auth.isAuthenticated() || isAnonymous(auth)) {
            return 1L; // Default test user
        }
        
        // Extract from principal name (e.g., user ID as string)
        String principalName = auth.getPrincipal().toString();
        try {
            return Long.parseLong(principalName);
        } catch (NumberFormatException e) {
            return 1L; // Default test user if parse fails
        }
    }

    /**
     * Check if the current user has the ADMIN role.
     */
    public boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || isAnonymous(auth)) {
            return false;
        }
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_ADMIN"));
    }

    /**
     * Check if the current user owns the given event or is an ADMIN.
     */
    public boolean canManageEvent(Long eventOwnerId) {
        if (isAdmin()) {
            return true;
        }
        return eventOwnerId.equals(getCurrentUserId());
    }

    /**
     * Verify that the user can manage the event, throw BusinessException if not.
     */
    public void requireCanManageEvent(Long eventOwnerId, String message) {
        if (!canManageEvent(eventOwnerId)) {
            throw new BusinessException(message != null ? message : "You do not have permission to manage this event");
        }
    }

    private boolean isAnonymous(Authentication auth) {
        return "anonymousUser".equals(auth.getPrincipal());
    }
}

