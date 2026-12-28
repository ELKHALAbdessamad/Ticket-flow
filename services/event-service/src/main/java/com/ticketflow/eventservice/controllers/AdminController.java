package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import com.ticketflow.eventservice.clients.KeycloakRolesClient;
import com.ticketflow.eventservice.clients.KeycloakRolesClient.Account;
import com.ticketflow.eventservice.clients.KeycloakRolesClient.Role;
import com.ticketflow.eventservice.dto.response.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Admin API controller - exposes aggregated data for administration panel
 */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private static final Set<String> DISPLAYED_ROLES = Set.of("CUSTOMER", "ORGANIZER", "ADMIN", "ENTRY_AGENT", "SUPPORT");

    private final CustomerServiceClient customerClient;
    private final KeycloakRolesClient keycloak;

    public AdminController(CustomerServiceClient customerClient, KeycloakRolesClient keycloak) {
        this.customerClient = customerClient;
        this.keycloak = keycloak;
    }

    @GetMapping("/users/keycloak")
    public PageResponse<Identity> getKeycloakUsers(
            @RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(20) int size,
            @RequestParam(defaultValue = "") @Size(max = 200) String search) {
        String query = search.strip();
        long count = keycloak.count(query);
        List<Identity> users = keycloak.accounts(page * size, size, query).stream()
                .map(this::identity).toList();
        return PageResponse.from(new PageImpl<>(users, PageRequest.of(page, size), count));
    }

    @PostMapping("/users/keycloak")
    public ResponseEntity<Identity> createKeycloakUser(@Valid @RequestBody CreateUserRequest request) {
        Role mapping = keycloak.role(request.role().name());
        if (mapping.composite() || !request.role().name().equals(mapping.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La définition de ce rôle doit être vérifiée dans Keycloak");
        }
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        String username = request.username().trim();
        String firstName = request.firstName().trim();
        String lastName = request.lastName().trim();
        boolean temporary = Boolean.TRUE.equals(request.temporaryPassword());

        String userId = keycloak.createAccount(username, email, firstName, lastName, request.password(), temporary);
        try {
            keycloak.changeRole(userId, mapping, true);
        } catch (RuntimeException error) {
            try {
                keycloak.deleteAccount(userId);
            } catch (RuntimeException ignored) {
                // Best-effort rollback
            }
            throw error;
        }

        if (request.role() == CreatableRole.ORGANIZER || request.role() == CreatableRole.ADMIN) {
            ensureBusinessProfile(firstName, lastName, email);
        }

        Identity created = identity(keycloak.account(userId));
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/users/keycloak/{id}")
    public ResponseEntity<Void> deleteKeycloakUser(@PathVariable @Size(max = 255) String id, Principal principal) {
        if (!id.matches("[A-Za-z0-9:_-]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant Keycloak invalide");
        }
        if (principal != null && id.equals(principal.getName())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous ne pouvez pas supprimer votre propre compte");
        }
        Account account = keycloak.account(id);
        if (account.serviceAccountClientId() != null
                || (account.username() != null && account.username().startsWith("service-account-"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Un compte de service ne peut pas être supprimé");
        }
        keycloak.deleteAccount(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/users/keycloak/{id}/roles/{role}")
    public ResponseEntity<Void> setKeycloakRole(
            @PathVariable @Size(max = 255) String id,
            @PathVariable EditableRole role,
            @Valid @RequestBody RoleChange request) {
        if (!id.matches("[A-Za-z0-9:_-]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant Keycloak invalide");
        }
        Identity user = identity(keycloak.account(id));
        if (!user.editable()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ce compte Keycloak est protégé");
        }
        boolean assigned = user.directRoles().contains(role.name());
        if (assigned == request.assigned()) {
            if (!assigned && user.roles().contains(role.name())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce rôle est hérité dans Keycloak");
            }
            return ResponseEntity.noContent().build();
        }
        Role mapping = keycloak.role(role.name());
        if (mapping.composite() || !role.name().equals(mapping.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La définition de ce rôle doit être vérifiée dans Keycloak");
        }
        keycloak.changeRole(id, mapping, request.assigned());
        return ResponseEntity.noContent().build();
    }

    private void ensureBusinessProfile(String firstName, String lastName, String email) {
        try {
            customerClient.getByEmail(email);
        } catch (Exception missing) {
            try {
                customerClient.create(new CustomerServiceClient.CreateCustomerRequest(firstName, lastName, email));
            } catch (Exception ignored) {
                // Will be created on demand or surfaced clearly if Customer Service is unreachable
            }
        }
    }

    private Identity identity(Account account) {
        List<String> effective = businessRoles(keycloak.roles(account.id(), true));
        List<String> direct = businessRoles(keycloak.roles(account.id(), false));
        boolean editable = !effective.contains("ADMIN") && !direct.contains("ADMIN")
                && account.serviceAccountClientId() == null
                && (account.username() == null || !account.username().startsWith("service-account-"));
        Instant createdAt = account.createdTimestamp() == null
                ? null : Instant.ofEpochMilli(account.createdTimestamp());
        return new Identity(account.id(), account.username(), account.email(), account.firstName(),
                account.lastName(), account.enabled(), createdAt, effective, direct, editable);
    }

    private static List<String> businessRoles(List<Role> roles) {
        return roles.stream().map(Role::name).filter(DISPLAYED_ROLES::contains).distinct().sorted().toList();
    }

    public enum EditableRole { CUSTOMER, ORGANIZER, ENTRY_AGENT, SUPPORT }
    public enum CreatableRole { ORGANIZER, ADMIN, ENTRY_AGENT, SUPPORT }
    public record RoleChange(@NotNull Boolean assigned) {}
    public record CreateUserRequest(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}", message = "Identifiant invalide (3-50 caractères alphanumériques, . _ -)") String username,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 100) String firstName,
            @NotBlank @Size(max = 100) String lastName,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotNull CreatableRole role,
            Boolean temporaryPassword) {}
    public record Identity(String id, String username, String email, String firstName, String lastName,
                           boolean active, Instant createdAt, List<String> roles, List<String> directRoles,
                           boolean editable) {}

    /**
     * GET /api/v1/admin/users - List all customers (users) with pagination
     * Requires ADMIN role
     */
    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<?>> getAllUsers(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        try {
            List<?> allCustomers = customerClient.listAllCustomers();
            if (allCustomers == null) {
                allCustomers = List.of();
            }
            int start = page * size;
            int end = Math.min(start + size, allCustomers.size());
            List<?> pageContent = allCustomers.subList(start, Math.max(start, end));
            Page<?> customerPage = new PageImpl<>(pageContent,
                    PageRequest.of(page, size),
                    allCustomers.size());
            return ResponseEntity.ok(PageResponse.from(customerPage.map(c -> c)));
        } catch (Exception e) {
            System.err.println("Error fetching users from Customer Service: " + e.getMessage());
            Page<?> emptyPage = new PageImpl<>(List.of(),
                    PageRequest.of(page, size),
                    0);
            return ResponseEntity.ok(PageResponse.from(emptyPage));
        }
    }
}
