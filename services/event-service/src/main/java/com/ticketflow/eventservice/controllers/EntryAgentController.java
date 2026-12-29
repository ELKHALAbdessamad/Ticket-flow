package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.clients.KeycloakRolesClient;
import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.EventEntryAgent;
import com.ticketflow.eventservice.repos.EventEntryAgentRepo;
import com.ticketflow.eventservice.repos.EventRepo;
import com.ticketflow.eventservice.service.EventService;
import com.ticketflow.eventservice.service.OrganizerIdentity;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/management")
public class EntryAgentController {

    private static final Set<String> PROTECTED_ROLES = Set.of("ADMIN", "ORGANIZER", "SUPPORT");

    private final EventEntryAgentRepo assignments;
    private final EventService eventService;
    private final EventRepo eventRepo;
    private final OrganizerIdentity organizerIdentity;
    private final KeycloakRolesClient keycloak;

    public EntryAgentController(EventEntryAgentRepo assignments,
                                EventService eventService,
                                EventRepo eventRepo,
                                OrganizerIdentity organizerIdentity,
                                KeycloakRolesClient keycloak) {
        this.assignments = assignments;
        this.eventService = eventService;
        this.eventRepo = eventRepo;
        this.organizerIdentity = organizerIdentity;
        this.keycloak = keycloak;
    }

    @GetMapping("/events/{eventId}/entry-access")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ENTRY_AGENT')")
    public ResponseEntity<Void> confirmEntryAccess(@PathVariable Long eventId, Principal principal) {
        if (canAccessEntries(eventId, principal)) {
            return ResponseEntity.noContent().build();
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès au contrôle des entrées refusé pour cet événement");
    }

    @GetMapping("/events/entry/me")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ENTRY_AGENT')")
    public List<EntryEventSummary> myEntryEvents(Principal principal) {
        Map<Long, EntryEventSummary> result = new LinkedHashMap<>();
        if (hasRole(principal, "ROLE_ORGANIZER")) {
            Long organizerId = organizerIdentity.requireId(principal);
            var owned = eventService.getOrganizerEvents(organizerId,
                    PageRequest.of(0, 100, Sort.by(Sort.Direction.ASC, "startDateTime")));
            for (Event event : owned.getContent()) {
                result.put(event.getId(), toSummary(event, "ORGANIZER"));
            }
        }
        if (hasRole(principal, "ROLE_ENTRY_AGENT")) {
            List<Long> assignedIds = assignments.findByAgentSub(principal.getName()).stream()
                    .map(EventEntryAgent::getEventId)
                    .distinct()
                    .toList();
            if (!assignedIds.isEmpty()) {
                for (Event event : eventRepo.findWithDetailsByIdIn(assignedIds)) {
                    result.putIfAbsent(event.getId(), toSummary(event, "ENTRY_AGENT"));
                }
            }
        }
        return List.copyOf(result.values());
    }

    @GetMapping("/entry-agents/candidates")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    public List<AgentCandidate> listCandidates() {
        try {
            return keycloak.membersOfRole("ENTRY_AGENT").stream()
                    .filter(KeycloakRolesClient.Account::enabled)
                    .map(acc -> new AgentCandidate(acc.id(), acc.username(), acc.firstName(), acc.lastName()))
                    .toList();
        } catch (ResponseStatusException error) {
            if (error.getStatusCode().value() == 404 || error.getStatusCode().value() == 502) {
                return List.of();
            }
            throw error;
        }
    }

    @GetMapping("/events/{eventId}/entry-agents")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    public List<AgentAssignmentResponse> listAgents(@PathVariable Long eventId, Principal principal) {
        requireOwnerOrAdmin(eventId, principal);
        return assignments.findByEventIdOrderByAssignedAtDesc(eventId).stream()
                .map(AgentAssignmentResponse::from)
                .toList();
    }

    @PostMapping("/events/{eventId}/entry-agents")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    @Transactional
    public ResponseEntity<AgentAssignmentResponse> assignAgent(
            @PathVariable Long eventId,
            @Valid @RequestBody AssignAgentRequest request,
            Principal principal) {
        requireOwnerOrAdmin(eventId, principal);
        String agentSub = request.agentSub().trim();
        var existing = assignments.findByEventIdAndAgentSub(eventId, agentSub);
        if (existing.isPresent()) {
            return ResponseEntity.ok(AgentAssignmentResponse.from(existing.get()));
        }
        String username = request.agentUsername() != null && !request.agentUsername().isBlank()
                ? request.agentUsername().trim()
                : agentSub;
        String email = request.agentEmail() != null && !request.agentEmail().isBlank()
                ? request.agentEmail().trim()
                : null;
        EventEntryAgent saved = assignments.save(new EventEntryAgent(
                eventId, agentSub, username, email, principal.getName()));
        return ResponseEntity.status(HttpStatus.CREATED).body(AgentAssignmentResponse.from(saved));
    }

    /**
     * Creates a dedicated ENTRY_AGENT account in Keycloak (role is hardcoded server-side)
     * and assigns it immediately to the specified event owned by the caller.
     */
    @PostMapping("/events/{eventId}/entry-agents/create")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    @Transactional
    public ResponseEntity<AgentAssignmentResponse> createAndAssignAgent(
            @PathVariable Long eventId,
            @Valid @RequestBody CreateAgentRequest request,
            Principal principal) {
        requireOwnerOrAdmin(eventId, principal);
        KeycloakRolesClient.Role entryRole = keycloak.role("ENTRY_AGENT");
        if (entryRole.composite() || !"ENTRY_AGENT".equals(entryRole.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Le rôle ENTRY_AGENT doit être vérifié dans Keycloak");
        }
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String firstName = request.firstName().trim();
        String lastName = request.lastName().trim();
        boolean temporary = Boolean.TRUE.equals(request.temporaryPassword());

        String agentSub = keycloak.createAccount(username, email, firstName, lastName, request.password(), temporary);
        try {
            keycloak.changeRole(agentSub, entryRole, true);
            EventEntryAgent saved = assignments.save(new EventEntryAgent(
                    eventId, agentSub, username, email, principal.getName()));
            return ResponseEntity.status(HttpStatus.CREATED).body(AgentAssignmentResponse.from(saved));
        } catch (RuntimeException error) {
            try {
                keycloak.deleteAccount(agentSub);
            } catch (RuntimeException ignored) {
                // Best-effort compensation
            }
            throw error;
        }
    }

    /**
     * Removes only the assignment link between the agent and the event.
     */
    @DeleteMapping("/events/{eventId}/entry-agents/{agentSub}")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    @Transactional
    public ResponseEntity<Void> removeAgent(
            @PathVariable Long eventId,
            @PathVariable String agentSub,
            Principal principal) {
        requireOwnerOrAdmin(eventId, principal);
        assignments.deleteByEventIdAndAgentSub(eventId, agentSub);
        return ResponseEntity.noContent().build();
    }

    /**
     * Unassigns the agent from the event and deletes the Keycloak account when it is
     * exclusively an ENTRY_AGENT with no remaining assignments on other events.
     */
    @DeleteMapping("/events/{eventId}/entry-agents/{agentSub}/account")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    @Transactional
    public DeleteAgentResult deleteAgentAccount(
            @PathVariable Long eventId,
            @PathVariable String agentSub,
            Principal principal) {
        requireOwnerOrAdmin(eventId, principal);
        if (!agentSub.matches("[A-Za-z0-9:_-]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant agent invalide");
        }
        if (!assignments.existsByEventIdAndAgentSub(eventId, agentSub)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Agent non affecté à cet événement");
        }

        assignments.deleteByEventIdAndAgentSub(eventId, agentSub);
        assignments.flush();

        if (assignments.countByAgentSub(agentSub) > 0) {
            return new DeleteAgentResult(false, "Agent retiré de cet événement (compte conservé car affecté à un autre événement).");
        }

        try {
            KeycloakRolesClient.Account account = keycloak.account(agentSub);
            if (account.serviceAccountClientId() != null
                    || (account.username() != null && account.username().startsWith("service-account-"))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Un compte de service ne peut pas être supprimé");
            }
            List<KeycloakRolesClient.Role> effectiveRoles = keycloak.roles(agentSub, true);
            boolean hasProtectedRole = effectiveRoles.stream()
                    .map(KeycloakRolesClient.Role::name)
                    .anyMatch(PROTECTED_ROLES::contains);
            if (hasProtectedRole) {
                return new DeleteAgentResult(false, "Agent retiré de cet événement (compte conservé car il possède d’autres droits).");
            }
            keycloak.deleteAccount(agentSub);
            return new DeleteAgentResult(true, "Agent retiré et compte supprimé.");
        } catch (ResponseStatusException error) {
            if (error.getStatusCode().value() == 404) {
                return new DeleteAgentResult(true, "Affectation retirée (compte déjà supprimé).");
            }
            throw error;
        }
    }

    private boolean canAccessEntries(Long eventId, Principal principal) {
        if (principal == null) {
            return false;
        }
        if (hasRole(principal, "ROLE_ORGANIZER")) {
            Long organizerId = organizerIdentity.requireId(principal);
            Event event = eventService.getForManagement(eventId);
            if (event.getOrganizerId().equals(organizerId)) {
                return true;
            }
        }
        if (hasRole(principal, "ROLE_ENTRY_AGENT")) {
            return assignments.existsByEventIdAndAgentSub(eventId, principal.getName());
        }
        return false;
    }

    private void requireOwnerOrAdmin(Long eventId, Principal principal) {
        if (hasRole(principal, "ROLE_ADMIN")) {
            eventService.getForManagement(eventId);
            return;
        }
        Long organizerId = organizerIdentity.requireId(principal);
        eventService.getOwnedEvent(eventId, organizerId);
    }

    private boolean hasRole(Principal principal, String role) {
        if (!(principal instanceof Authentication auth)) {
            return false;
        }
        return auth.getAuthorities().stream().anyMatch(a -> role.equals(a.getAuthority()));
    }

    private static EntryEventSummary toSummary(Event event, String accessType) {
        String venue = event.getVenue() == null ? ""
                : event.getVenue().getName() + ", " + event.getVenue().getCity();
        return new EntryEventSummary(event.getId(), event.getTitle(), event.getStatus().name(),
                event.getStartDateTime(), venue, accessType);
    }

    public record AssignAgentRequest(
            @NotBlank @Size(max = 100) String agentSub,
            @Size(max = 150) String agentUsername,
            @Size(max = 255) String agentEmail) {}

    public record CreateAgentRequest(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}", message = "Identifiant invalide (3-50 caractères)") String username,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 100) String firstName,
            @NotBlank @Size(max = 100) String lastName,
            @NotBlank @Size(min = 8, max = 128) String password,
            Boolean temporaryPassword) {}

    public record DeleteAgentResult(boolean accountDeleted, String message) {}

    public record AgentAssignmentResponse(
            Long id,
            Long eventId,
            String agentSub,
            String agentUsername,
            Instant assignedAt) {
        static AgentAssignmentResponse from(EventEntryAgent entity) {
            return new AgentAssignmentResponse(entity.getId(), entity.getEventId(),
                    entity.getAgentSub(), entity.getAgentUsername(), entity.getAssignedAt());
        }
    }

    public record AgentCandidate(String id, String username, String firstName, String lastName) {}

    public record EntryEventSummary(Long id, String title, String status,
                                    Instant startDateTime, String venue, String accessType) {}
}
