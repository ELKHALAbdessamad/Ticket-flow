package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.repository.TicketRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/support")
public class SupportIncidentController {

    private static final List<String> ALLOWED_STATUSES = List.of("OPEN", "IN_PROGRESS", "RESOLVED");
    private static final List<String> ALLOWED_CATEGORIES = List.of("BILLET_PDF", "PAIEMENT", "ACCES_ENTREE", "AUTRE");

    private final JdbcTemplate jdbc;
    private final TicketRepository ticketRepository;

    public SupportIncidentController(JdbcTemplate jdbc, TicketRepository ticketRepository) {
        this.jdbc = jdbc;
        this.ticketRepository = ticketRepository;
    }

    @PostMapping("/incidents")
    public IncidentRow createIncident(@Valid @RequestBody CreateIncidentRequest request,
                                      @AuthenticationPrincipal Jwt principal) {
        requireAuth(principal);
        String sub = principal.getSubject() != null ? principal.getSubject() : "unknown";
        String email = firstNonBlank(principal.getClaimAsString("email"),
                principal.getClaimAsString("preferred_username"), "client@ticketflow.local");
        String name = firstNonBlank(principal.getClaimAsString("name"),
                principal.getClaimAsString("preferred_username"), "Client");
        String category = request.category() == null ? "AUTRE" : request.category().toUpperCase(Locale.ROOT);
        if (!ALLOWED_CATEGORIES.contains(category)) {
            category = "AUTRE";
        }
        String ref = request.referenceCode() == null || request.referenceCode().isBlank()
                ? null : request.referenceCode().trim();

        KeyHolder keyHolder = new GeneratedKeyHolder();
        String finalCategory = category;
        String finalRef = ref;
        jdbc.update(con -> {
            var ps = con.prepareStatement("""
                    INSERT INTO support_incidents
                    (customer_sub, customer_email, customer_name, reference_code, category, subject, description, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN')
                    """, new String[]{"id"});
            ps.setString(1, sub);
            ps.setString(2, email);
            ps.setString(3, name);
            ps.setString(4, finalRef);
            ps.setString(5, finalCategory);
            ps.setString(6, request.subject().trim());
            ps.setString(7, request.description().trim());
            return ps;
        }, keyHolder);
        long id = keyHolder.getKey() != null ? keyHolder.getKey().longValue() : 0L;
        return findById(id);
    }

    @GetMapping("/incidents/me")
    public List<IncidentRow> myIncidents(@AuthenticationPrincipal Jwt principal) {
        requireAuth(principal);
        String sub = principal.getSubject() != null ? principal.getSubject() : "";
        return jdbc.query("""
                SELECT id, customer_email, customer_name, reference_code, category, subject, description,
                       status, resolution_note, assigned_to, created_at, updated_at
                FROM support_incidents
                WHERE customer_sub = ?
                ORDER BY created_at DESC, id DESC
                LIMIT 50
                """, (rs, i) -> mapRow(rs), sub);
    }

    @GetMapping("/incidents")
    public List<IncidentRow> listIncidents(@RequestParam(required = false) String status,
                                           @AuthenticationPrincipal Jwt principal) {
        requireSupportOrAdmin(principal);
        if (status != null && !status.isBlank() && ALLOWED_STATUSES.contains(status.toUpperCase(Locale.ROOT))) {
            return jdbc.query("""
                    SELECT id, customer_email, customer_name, reference_code, category, subject, description,
                           status, resolution_note, assigned_to, created_at, updated_at
                    FROM support_incidents
                    WHERE status = ?
                    ORDER BY created_at DESC, id DESC
                    LIMIT 100
                    """, (rs, i) -> mapRow(rs), status.toUpperCase(Locale.ROOT));
        }
        return jdbc.query("""
                SELECT id, customer_email, customer_name, reference_code, category, subject, description,
                       status, resolution_note, assigned_to, created_at, updated_at
                FROM support_incidents
                ORDER BY created_at DESC, id DESC
                LIMIT 100
                """, (rs, i) -> mapRow(rs));
    }

    @PatchMapping("/incidents/{id}")
    public IncidentRow updateIncident(@PathVariable Long id,
                                      @Valid @RequestBody UpdateIncidentRequest request,
                                      @AuthenticationPrincipal Jwt principal) {
        requireSupportOrAdmin(principal);
        String newStatus = request.status() == null ? "IN_PROGRESS" : request.status().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(newStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Statut invalide");
        }
        String actor = firstNonBlank(principal.getClaimAsString("preferred_username"),
                principal.getClaimAsString("name"), "support");
        String note = request.resolutionNote() == null ? null : request.resolutionNote().trim();
        int updated = jdbc.update("""
                UPDATE support_incidents
                SET status = ?, resolution_note = ?, assigned_to = ?
                WHERE id = ?
                """, newStatus, note, actor, id);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident introuvable");
        }
        return findById(id);
    }

    /**
     * Read-only diagnostic ticket lookup for SUPPORT/ADMIN:
     * NEVER exposes raw QR code payloads, tokens, or payment/revenue totals.
     */
    @GetMapping("/tickets/lookup")
    public SafeTicketDiagnostic lookupTicket(@RequestParam @NotBlank @Size(max = 100) String code,
                                             @AuthenticationPrincipal Jwt principal) {
        requireSupportOrAdmin(principal);
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        Ticket ticket = ticketRepository.findByTicketCode(normalized)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable"));
        return new SafeTicketDiagnostic(
                ticket.getTicketCode(),
                ticket.getBookingId(),
                ticket.getEventId(),
                ticket.getEventTitle(),
                ticket.getTicketTierName(),
                ticket.getStatus().name(),
                maskEmail(ticket.getCustomerEmail()),
                ticket.getIssuedAt(),
                ticket.getValidatedAt());
    }

    private IncidentRow findById(long id) {
        var rows = jdbc.query("""
                SELECT id, customer_email, customer_name, reference_code, category, subject, description,
                       status, resolution_note, assigned_to, created_at, updated_at
                FROM support_incidents WHERE id = ?
                """, (rs, i) -> mapRow(rs), id);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident introuvable");
        }
        return rows.getFirst();
    }

    private static IncidentRow mapRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        Timestamp created = rs.getTimestamp("created_at");
        Timestamp updated = rs.getTimestamp("updated_at");
        return new IncidentRow(
                rs.getLong("id"),
                rs.getString("customer_email"),
                rs.getString("customer_name"),
                rs.getString("reference_code"),
                rs.getString("category"),
                rs.getString("subject"),
                rs.getString("description"),
                rs.getString("status"),
                rs.getString("resolution_note"),
                rs.getString("assigned_to"),
                created != null ? created.toInstant() : Instant.now(),
                updated != null ? updated.toInstant() : Instant.now());
    }

    private static void requireAuth(Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }

    private static void requireSupportOrAdmin(Jwt principal) {
        requireAuth(principal);
        if (!hasRole(principal, "SUPPORT") && !hasRole(principal, "ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé à l’équipe Support ou Administration");
        }
    }

    private static boolean hasRole(Jwt principal, String role) {
        Map<String, Object> realmAccess = principal.getClaimAsMap("realm_access");
        return realmAccess != null
                && realmAccess.get("roles") instanceof Collection<?> roles
                && roles.contains(role);
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return "";
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int idx = email.indexOf('@');
        String local = email.substring(0, idx);
        String prefix = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return prefix + "***" + email.substring(idx);
    }

    public record CreateIncidentRequest(
            @Size(max = 40) String category,
            @Size(max = 100) String referenceCode,
            @NotBlank @Size(max = 150) String subject,
            @NotBlank @Size(max = 2000) String description) {}

    public record UpdateIncidentRequest(
            @NotBlank @Size(max = 24) String status,
            @Size(max = 1500) String resolutionNote) {}

    public record IncidentRow(
            long id,
            String customerEmail,
            String customerName,
            String referenceCode,
            String category,
            String subject,
            String description,
            String status,
            String resolutionNote,
            String assignedTo,
            Instant createdAt,
            Instant updatedAt) {}

    public record SafeTicketDiagnostic(
            String ticketCode,
            Long bookingId,
            Long eventId,
            String eventTitle,
            String ticketTierName,
            String status,
            String maskedCustomerEmail,
            Instant issuedAt,
            Instant validatedAt) {}
}
