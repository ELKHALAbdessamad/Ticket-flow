package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.repository.TicketRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Collection;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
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
@RequestMapping("/api/v1/pro")
public class ProFeaturesController {

    private final JdbcTemplate jdbc;
    private final TicketRepository ticketRepository;
    private final String hmacSecret;

    public ProFeaturesController(JdbcTemplate jdbc,
                                 TicketRepository ticketRepository,
                                 @Value("${ticketflow.dynamic-qr.secret:ticketflow-dev-hmac-secret-2026}") String hmacSecret) {
        this.jdbc = jdbc;
        this.ticketRepository = ticketRepository;
        this.hmacSecret = hmacSecret;
    }

    // ─────────────────── PROMO CODES ───────────────────

    @GetMapping("/promos/mine")
    public List<Map<String, Object>> myPromos(@AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        if (hasRole(jwt, "ADMIN")) {
            return jdbc.queryForList("SELECT id, event_id, code, discount_percent, max_uses, used_count, min_amount, expires_at, active, created_at FROM promo_codes ORDER BY id DESC LIMIT 100");
        }
        return jdbc.queryForList("SELECT id, event_id, code, discount_percent, max_uses, used_count, min_amount, expires_at, active, created_at FROM promo_codes WHERE owner_sub = ? ORDER BY id DESC LIMIT 100", jwt.getSubject());
    }

    @PostMapping("/promos")
    public Map<String, Object> createPromo(@Valid @RequestBody CreatePromoRequest req, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        String code = req.code().trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_-]", "");
        if (code.length() < 3) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code promo trop court (min 3 caractères).");
        }
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM promo_codes WHERE code = ?", Integer.class, code);
        if (exists != null && exists > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce code promo existe déjà.");
        }
        jdbc.update("""
                INSERT INTO promo_codes (event_id, code, discount_percent, max_uses, min_amount, expires_at, active, owner_sub)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)
                """, req.eventId(), code, req.discountPercent(),
                req.maxUses() == null ? 100 : req.maxUses(),
                req.minAmount() == null ? BigDecimal.ZERO : req.minAmount(),
                req.expiresAt(), jwt.getSubject());
        return jdbc.queryForMap("SELECT id, event_id, code, discount_percent, max_uses, used_count, min_amount, expires_at, active, created_at FROM promo_codes WHERE code = ?", code);
    }

    @PatchMapping("/promos/{id}/toggle")
    public Map<String, Object> togglePromo(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        var rows = jdbc.queryForList("SELECT id, active, owner_sub FROM promo_codes WHERE id = ?", id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Code promo introuvable.");
        Map<String, Object> row = rows.getFirst();
        if (!hasRole(jwt, "ADMIN") && !jwt.getSubject().equals(row.get("owner_sub"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        int next = Boolean.TRUE.equals(row.get("active")) || Integer.valueOf(1).equals(row.get("active")) ? 0 : 1;
        jdbc.update("UPDATE promo_codes SET active = ? WHERE id = ?", next, id);
        return jdbc.queryForMap("SELECT id, event_id, code, discount_percent, max_uses, used_count, min_amount, expires_at, active, created_at FROM promo_codes WHERE id = ?", id);
    }

    @GetMapping("/promos/validate")
    public Map<String, Object> validatePromo(@RequestParam String code,
                                             @RequestParam(required = false) Long eventId,
                                             @RequestParam(defaultValue = "0") BigDecimal amount) {
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        var rows = jdbc.queryForList("SELECT id, event_id, code, discount_percent, max_uses, used_count, min_amount, expires_at, active FROM promo_codes WHERE code = ?", normalized);
        if (rows.isEmpty()) return Map.of("valid", false, "reason", "Code promo introuvable.");
        Map<String, Object> row = rows.getFirst();
        boolean active = Boolean.TRUE.equals(row.get("active")) || Integer.valueOf(1).equals(row.get("active"));
        if (!active) return Map.of("valid", false, "reason", "Ce code promo est désactivé.");
        Object evId = row.get("event_id");
        if (evId != null && eventId != null && ((Number) evId).longValue() != eventId) {
            return Map.of("valid", false, "reason", "Ce code promo ne s’applique pas à cet événement.");
        }
        int maxUses = ((Number) row.get("max_uses")).intValue();
        int used = ((Number) row.get("used_count")).intValue();
        if (used >= maxUses) return Map.of("valid", false, "reason", "Quota d’utilisation atteint.");
        BigDecimal minAmount = new BigDecimal(String.valueOf(row.get("min_amount")));
        if (amount.compareTo(minAmount) < 0) {
            return Map.of("valid", false, "reason", "Montant minimum requis : " + minAmount + " €.");
        }
        int pct = ((Number) row.get("discount_percent")).intValue();
        BigDecimal discount = amount.multiply(BigDecimal.valueOf(pct)).divide(BigDecimal.valueOf(100));
        return Map.of(
                "valid", true,
                "code", normalized,
                "discountPercent", pct,
                "discountAmount", discount,
                "finalAmount", amount.subtract(discount).max(BigDecimal.ZERO));
    }

    // ─────────────────── REFERRALS / AMBASSADORS ───────────────────

    @PostMapping("/referrals/track")
    public Map<String, Object> trackReferral(@Valid @RequestBody ReferralTrackRequest req) {
        String code = req.refCode().trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_-]", "");
        if (code.isBlank()) return Map.of("tracked", false);
        jdbc.update("""
                INSERT INTO referral_clicks (event_id, ref_code, clicks)
                VALUES (?, ?, 1)
                ON DUPLICATE KEY UPDATE clicks = clicks + 1
                """, req.eventId(), code);
        return Map.of("tracked", true, "refCode", code);
    }

    @GetMapping("/referrals/mine")
    public List<Map<String, Object>> myReferrals(@AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        return jdbc.queryForList("SELECT event_id, ref_code, clicks, updated_at FROM referral_clicks ORDER BY clicks DESC LIMIT 50");
    }

    // ─────────────────── WAITLIST ───────────────────

    @PostMapping("/waitlist")
    public Map<String, Object> joinWaitlist(@Valid @RequestBody WaitlistRequest req, @AuthenticationPrincipal Jwt jwt) {
        requireAuth(jwt);
        String email = firstNonBlank(jwt.getClaimAsString("email"), jwt.getClaimAsString("preferred_username"), "client@ticketflow.local");
        String name = firstNonBlank(jwt.getClaimAsString("name"), jwt.getClaimAsString("preferred_username"), "Client");
        jdbc.update("""
                INSERT INTO waitlist_entries (event_id, tier_name, customer_sub, customer_email, customer_name, status)
                VALUES (?, ?, ?, ?, ?, 'WAITING')
                """, req.eventId(), req.tierName().trim(), jwt.getSubject(), email, name);
        return Map.of("joined", true, "status", "WAITING", "tierName", req.tierName().trim());
    }

    @GetMapping("/waitlist/me")
    public List<Map<String, Object>> myWaitlist(@AuthenticationPrincipal Jwt jwt) {
        requireAuth(jwt);
        return jdbc.queryForList("SELECT id, event_id, tier_name, status, created_at FROM waitlist_entries WHERE customer_sub = ? ORDER BY id DESC LIMIT 50", jwt.getSubject());
    }

    @GetMapping("/waitlist/event/{eventId}")
    public List<Map<String, Object>> waitlistForEvent(@PathVariable Long eventId, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN", "SUPPORT");
        return jdbc.queryForList("SELECT id, event_id, tier_name, customer_name, customer_email, status, created_at FROM waitlist_entries WHERE event_id = ? ORDER BY id ASC LIMIT 200", eventId);
    }

    // ─────────────────── VERIFIED REVIEWS ───────────────────

    @GetMapping("/reviews/event/{eventId}")
    public List<Map<String, Object>> reviewsForEvent(@PathVariable Long eventId) {
        return jdbc.queryForList("SELECT id, event_id, customer_name, rating, comment, verified_ticket_code IS NOT NULL AS verified, created_at FROM event_reviews WHERE event_id = ? ORDER BY created_at DESC LIMIT 50", eventId);
    }

    @PostMapping("/reviews")
    public Map<String, Object> postReview(@Valid @RequestBody ReviewRequest req, @AuthenticationPrincipal Jwt jwt) {
        requireAuth(jwt);
        String name = firstNonBlank(jwt.getClaimAsString("name"), jwt.getClaimAsString("preferred_username"), "Spectateur");
        String email = firstNonBlank(jwt.getClaimAsString("email"), "");
        String verifiedCode = ticketRepository.findByEventId(req.eventId()).stream()
                .filter(t -> t.getStatus() == TicketStatus.VALIDATED && email.equalsIgnoreCase(t.getCustomerEmail()))
                .map(Ticket::getTicketCode)
                .findFirst().orElse(null);
        jdbc.update("""
                INSERT INTO event_reviews (event_id, customer_sub, customer_name, rating, comment, verified_ticket_code)
                VALUES (?, ?, ?, ?, ?, ?)
                """, req.eventId(), jwt.getSubject(), name, req.rating(), req.comment().trim(), verifiedCode);
        return Map.of("saved", true, "verified", verifiedCode != null);
    }

    // ─────────────────── DYNAMIC QR (HMAC-SHA256 30s) ───────────────────

    @GetMapping("/tickets/{ticketId}/dynamic-qr")
    public Map<String, Object> dynamicQr(@PathVariable Long ticketId, @AuthenticationPrincipal Jwt jwt) {
        requireAuth(jwt);
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable."));
        long windowSeconds = 30L;
        long now = Instant.now().getEpochSecond();
        long windowId = now / windowSeconds;
        long expiresIn = windowSeconds - (now % windowSeconds);
        String payload = ticket.getTicketCode() + ":" + ticket.getEventId() + ":" + windowId;
        String sig = hmacHex(payload).substring(0, 16).toUpperCase(Locale.ROOT);
        return Map.of(
                "ticketCode", ticket.getTicketCode(),
                "dynamicToken", "DYN-" + sig + "-" + windowId,
                "expiresInSeconds", expiresIn,
                "windowSeconds", windowSeconds,
                "status", ticket.getStatus().name());
    }

    // ─────────────────── ATOMIC TICKET TRANSFER ───────────────────

    @PostMapping("/tickets/{ticketId}/transfer")
    @Transactional
    public Map<String, Object> transferTicket(@PathVariable Long ticketId,
                                              @Valid @RequestBody TransferRequest req,
                                              @AuthenticationPrincipal Jwt jwt) {
        requireAuth(jwt);
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable."));
        if (ticket.getStatus() != TicketStatus.ISSUED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Seul un billet valide non utilisé peut être transféré.");
        }
        String callerEmail = firstNonBlank(jwt.getClaimAsString("email"), jwt.getClaimAsString("preferred_username"), "");
        boolean isAdmin = hasRole(jwt, "ADMIN");
        if (!isAdmin && !callerEmail.isBlank() && !callerEmail.equalsIgnoreCase(ticket.getCustomerEmail())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez transférer que vos propres billets.");
        }
        String newEmail = req.recipientEmail().trim().toLowerCase(Locale.ROOT);
        if (newEmail.equalsIgnoreCase(ticket.getCustomerEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indiquez une autre adresse e-mail.");
        }
        String oldCode = ticket.getTicketCode();
        String newCode = "TKT-" + UUID.randomUUID().toString().substring(0, 13).toUpperCase(Locale.ROOT);
        String newName = firstNonBlank(req.recipientName(), newEmail.split("@")[0]);

        jdbc.update("UPDATE tickets SET ticket_code = ?, customer_email = ?, customer_name = ?, qr_code_data = ?, updated_at = NOW() WHERE id = ?",
                newCode, newEmail, newName, "TICKETFLOW:" + newCode + ":" + ticket.getEventId(), ticket.getId());
        jdbc.update("""
                INSERT INTO ticket_transfers (ticket_id, old_code, new_code, from_email, to_email, transferred_by_sub)
                VALUES (?, ?, ?, ?, ?, ?)
                """, ticket.getId(), oldCode, newCode, ticket.getCustomerEmail(), newEmail, jwt.getSubject());

        return Map.of(
                "transferred", true,
                "oldCodeInvalidated", oldCode,
                "newTicketCode", newCode,
                "recipientEmail", maskEmail(newEmail));
    }

    // ─────────────────── ANNOUNCEMENTS HISTORY ───────────────────

    @GetMapping("/announcements/mine")
    public List<Map<String, Object>> myAnnouncements(@AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        if (hasRole(jwt, "ADMIN")) {
            return jdbc.queryForList("SELECT id, event_id, event_title, subject, message, recipients_count, created_at FROM event_announcements ORDER BY id DESC LIMIT 50");
        }
        return jdbc.queryForList("SELECT id, event_id, event_title, subject, message, recipients_count, created_at FROM event_announcements WHERE organizer_sub = ? ORDER BY id DESC LIMIT 50", jwt.getSubject());
    }

    @PostMapping("/announcements")
    public Map<String, Object> recordAnnouncement(@Valid @RequestBody AnnouncementRequest req, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN");
        List<String> recipients = ticketRepository.findByEventId(req.eventId()).stream()
                .filter(t -> t.getStatus() != TicketStatus.CANCELLED && t.getCustomerEmail() != null && !t.getCustomerEmail().isBlank())
                .map(Ticket::getCustomerEmail)
                .distinct()
                .toList();
        jdbc.update("""
                INSERT INTO event_announcements (event_id, event_title, organizer_sub, subject, message, recipients_count)
                VALUES (?, ?, ?, ?, ?, ?)
                """, req.eventId(), req.eventTitle().trim(), jwt.getSubject(), req.subject().trim(), req.message().trim(), recipients.size());
        return Map.of("saved", true, "recipientsCount", recipients.size(), "recipients", recipients);
    }

    // ─────────────────── PARTICIPANTS LIST ───────────────────

    @GetMapping("/participants/event/{eventId}")
    public List<Map<String, Object>> participantsForEvent(@PathVariable Long eventId, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN", "SUPPORT");
        return ticketRepository.findByEventId(eventId).stream()
                .map(t -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", t.getId());
                    row.put("ticketCode", t.getTicketCode());
                    row.put("customerName", t.getCustomerName());
                    row.put("customerEmail", hasRole(jwt, "SUPPORT") ? maskEmail(t.getCustomerEmail()) : t.getCustomerEmail());
                    row.put("tierName", t.getTicketTierName());
                    row.put("status", t.getStatus().name());
                    row.put("validatedAt", t.getValidatedAt());
                    row.put("issuedAt", t.getIssuedAt());
                    return row;
                }).toList();
    }

    // ─────────────────── MODERATION (ADMIN) ───────────────────

    @GetMapping("/moderation")
    public List<Map<String, Object>> listModeration(@AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ADMIN");
        return jdbc.queryForList("SELECT id, event_id, event_title, action, reason, admin_name, created_at FROM event_moderations ORDER BY id DESC LIMIT 100");
    }

    @PostMapping("/moderation")
    public Map<String, Object> addModeration(@Valid @RequestBody ModerationRequest req, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ADMIN");
        String adminName = firstNonBlank(jwt.getClaimAsString("preferred_username"), jwt.getClaimAsString("name"), "admin");
        String action = req.action().trim().toUpperCase(Locale.ROOT);
        jdbc.update("""
                INSERT INTO event_moderations (event_id, event_title, action, reason, admin_sub, admin_name)
                VALUES (?, ?, ?, ?, ?, ?)
                """, req.eventId(), req.eventTitle().trim(), action, req.reason().trim(), jwt.getSubject(), adminName);
        return Map.of("saved", true, "eventId", req.eventId(), "action", action);
    }

    // ─────────────────── LIVE WAR ROOM STATS ───────────────────

    @GetMapping("/live/{eventId}")
    public Map<String, Object> liveStats(@PathVariable Long eventId, @AuthenticationPrincipal Jwt jwt) {
        requireAnyRole(jwt, "ORGANIZER", "ADMIN", "ENTRY_AGENT");
        List<Ticket> tickets = ticketRepository.findByEventId(eventId);
        long issued = tickets.stream().filter(t -> t.getStatus() != TicketStatus.CANCELLED).count();
        long validated = tickets.stream().filter(t -> t.getStatus() == TicketStatus.VALIDATED).count();
        long cancelled = tickets.stream().filter(t -> t.getStatus() == TicketStatus.CANCELLED).count();
        Map<String, Long> byHour = new LinkedHashMap<>();
        for (Ticket t : tickets) {
            if (t.getValidatedAt() != null) {
                int hour = t.getValidatedAt().atZone(ZoneId.of("Africa/Casablanca")).getHour();
                String bucket = String.format(Locale.ROOT, "%02dh", hour);
                byHour.merge(bucket, 1L, Long::sum);
            }
        }
        List<Map<String, Object>> hourly = byHour.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> Map.<String, Object>of("hour", e.getKey(), "count", e.getValue()))
                .toList();
        return Map.of(
                "eventId", eventId,
                "issued", issued,
                "validated", validated,
                "remaining", Math.max(0, issued - validated),
                "cancelled", cancelled,
                "ratePercent", issued > 0 ? Math.round((validated * 100.0) / issued) : 0,
                "hourlyCheckins", hourly,
                "checkedAt", Instant.now().toString());
    }

    // ─────────────────── HELPERS ───────────────────

    private String hmacHex(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return Integer.toHexString(data.hashCode());
        }
    }

    private static void requireAuth(Jwt jwt) {
        if (jwt == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }

    private static void requireAnyRole(Jwt jwt, String... roles) {
        requireAuth(jwt);
        for (String role : roles) {
            if (hasRole(jwt, role)) return;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé.");
    }

    private static boolean hasRole(Jwt jwt, String role) {
        Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
        return realm != null && realm.get("roles") instanceof Collection<?> r && r.contains(role);
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) if (v != null && !v.isBlank()) return v;
        return "";
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int idx = email.indexOf('@');
        String local = email.substring(0, idx);
        return (local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2)) + "***" + email.substring(idx);
    }

    public record CreatePromoRequest(Long eventId, @NotBlank @Size(max = 40) String code,
                                     @NotNull @Min(1) @Max(90) Integer discountPercent,
                                     @Min(1) @Max(100000) Integer maxUses,
                                     BigDecimal minAmount, String expiresAt) {}
    public record ReferralTrackRequest(@NotNull Long eventId, @NotBlank @Size(max = 60) String refCode) {}
    public record WaitlistRequest(@NotNull Long eventId, @NotBlank @Size(max = 80) String tierName) {}
    public record ReviewRequest(@NotNull Long eventId, @NotNull @Min(1) @Max(5) Integer rating,
                                @NotBlank @Size(max = 1200) String comment) {}
    public record TransferRequest(@NotBlank @Email @Size(max = 255) String recipientEmail,
                                  @Size(max = 120) String recipientName) {}
    public record AnnouncementRequest(@NotNull Long eventId, @NotBlank @Size(max = 180) String eventTitle,
                                      @NotBlank @Size(max = 180) String subject,
                                      @NotBlank @Size(max = 3000) String message) {}
    public record ModerationRequest(@NotNull Long eventId, @NotBlank @Size(max = 180) String eventTitle,
                                    @NotBlank @Size(max = 32) String action,
                                    @NotBlank @Size(max = 800) String reason) {}
}
