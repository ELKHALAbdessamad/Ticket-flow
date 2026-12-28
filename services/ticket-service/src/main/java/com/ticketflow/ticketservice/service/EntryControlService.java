package com.ticketflow.ticketservice.service;

import com.ticketflow.ticketservice.entity.EntryValidation;
import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketGroup;
import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.exception.TicketStateConflict;
import com.ticketflow.ticketservice.repository.EntryValidationRepository;
import com.ticketflow.ticketservice.repository.TicketGroupRepository;
import com.ticketflow.ticketservice.repository.TicketRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EntryControlService {

    private static final Logger log = LoggerFactory.getLogger(EntryControlService.class);
    private static final Pattern INDIVIDUAL_PATTERN = Pattern.compile(
            "^(?:TICKET:)?(TKT-[0-9A-F]{8}-[0-9A-F]{4})(?:\\|EVENT:\\d+\\|CUSTOMER:\\d+\\|BOOKING:\\d+)?$",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern GROUP_PATTERN = Pattern.compile(
            "^(?:GROUP:)?(GRP-[0-9A-F]{32})$",
            Pattern.CASE_INSENSITIVE);

    private final TicketRepository ticketRepository;
    private final TicketGroupRepository groupRepository;
    private final EntryValidationRepository auditRepository;
    private final QRCodeService qrCodeService;
    private final RestClient events;

    public EntryControlService(TicketRepository ticketRepository,
                               TicketGroupRepository groupRepository,
                               EntryValidationRepository auditRepository,
                               QRCodeService qrCodeService,
                               RestClient.Builder http,
                               @Value("${ticketflow.clients.event-url:http://localhost:8082}") String eventUrl) {
        this.ticketRepository = ticketRepository;
        this.groupRepository = groupRepository;
        this.auditRepository = auditRepository;
        this.qrCodeService = qrCodeService;
        this.events = http.clone().baseUrl(eventUrl).build();
    }

    public ParsedCode parseCode(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code de billet requis");
        }
        String trimmed = rawCode.trim();
        Matcher groupMatcher = GROUP_PATTERN.matcher(trimmed);
        if (groupMatcher.matches()) {
            return new ParsedCode(CodeType.GROUP, groupMatcher.group(1).toUpperCase(Locale.ROOT));
        }
        Matcher ticketMatcher = INDIVIDUAL_PATTERN.matcher(trimmed);
        if (ticketMatcher.matches()) {
            return new ParsedCode(CodeType.INDIVIDUAL, ticketMatcher.group(1).toUpperCase(Locale.ROOT));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Format de code TicketFlow invalide");
    }

    /**
     * Read-only scan/lookup: verifies authorization and returns admission status without consuming any entry.
     */
    @Transactional(readOnly = true)
    public EntryLookupResponse lookup(String rawCode, Jwt principal) {
        requireEntryRole(principal);
        ParsedCode parsed = parseCode(rawCode);
        if (parsed.type() == CodeType.INDIVIDUAL) {
            Ticket ticket = ticketRepository.findByTicketCode(parsed.normalizedCode())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable"));
            verifyEntryAccess(ticket.getEventId(), principal);
            int remaining = ticket.getStatus() == TicketStatus.ISSUED ? 1 : 0;
            int validated = ticket.getStatus() == TicketStatus.VALIDATED ? 1 : 0;
            int cancelled = ticket.getStatus() == TicketStatus.CANCELLED ? 1 : 0;
            String message = switch (ticket.getStatus()) {
                case ISSUED -> "Billet valide · 1 entrée disponible";
                case VALIDATED -> "Billet déjà utilisé";
                case CANCELLED -> "Billet annulé";
            };
            return new EntryLookupResponse(
                    "INDIVIDUAL", ticket.getEventId(), ticket.getEventTitle(),
                    ticket.getTicketTierName(), ticket.getStatus().name(),
                    1, remaining, validated, cancelled,
                    remaining > 0, false, message, ticket.getValidatedAt());
        }

        TicketGroup group = groupRepository.findByGroupCode(parsed.normalizedCode())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet de groupe introuvable"));
        verifyEntryAccess(group.getEventId(), principal);
        List<Ticket> tickets = ticketRepository.findByBookingIdAndEventIdOrderById(
                group.getBookingId(), group.getEventId());
        if (tickets.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Aucun billet rattaché à ce groupe");
        }
        return buildGroupLookup(group, tickets);
    }

    /**
     * Atomic validation with pessimistic locking, idempotency replay, and privacy-safe audit logging.
     */
    @Transactional
    public EntryValidationResponse validate(String rawCode, EntryMode mode, String idempotencyKey, Jwt principal) {
        requireEntryRole(principal);
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.trim().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Clé d’idempotence invalide");
        }
        String key = idempotencyKey.trim();

        var existingAudit = auditRepository.findByIdempotencyKey(key);
        if (existingAudit.isPresent()) {
            EntryValidation prior = existingAudit.get();
            verifyEntryAccess(prior.getEventId(), principal);
            return new EntryValidationResponse(
                    prior.getMode(), prior.getEventId(), prior.getEventTitle(),
                    prior.getTicketTierName(), prior.getConsumedCount(),
                    prior.getRemainingAfter(), prior.getValidatedAt(), true);
        }

        ParsedCode parsed = parseCode(rawCode);
        String actorSub = principal.getSubject() != null ? principal.getSubject() : "unknown";
        String actorName = resolveActorName(principal);
        Instant now = Instant.now();

        if (parsed.type() == CodeType.INDIVIDUAL) {
            if (mode != null && mode != EntryMode.INDIVIDUAL && mode != EntryMode.GROUP_ONE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mode incompatible avec un billet individuel");
            }
            Ticket ticket = ticketRepository.findLockedByTicketCode(parsed.normalizedCode())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet introuvable"));
            verifyEntryAccess(ticket.getEventId(), principal);
            ticket.validate(now);
            ticketRepository.save(ticket);

            EntryValidation audit = auditRepository.save(new EntryValidation(
                    key, ticket.getEventId(), ticket.getBookingId(), null,
                    actorSub, actorName, EntryMode.INDIVIDUAL.name(), 1, 0,
                    ticket.getEventTitle(), ticket.getTicketTierName(), now));

            log.info("Entry validated: eventId={}, mode=INDIVIDUAL, consumed=1, remaining=0, actorSub={}",
                    audit.getEventId(), actorSub);
            return new EntryValidationResponse(
                    audit.getMode(), audit.getEventId(), audit.getEventTitle(),
                    audit.getTicketTierName(), 1, 0, now, false);
        }

        EntryMode effectiveMode = mode == null ? EntryMode.GROUP_ONE : mode;
        if (effectiveMode == EntryMode.INDIVIDUAL) {
            effectiveMode = EntryMode.GROUP_ONE;
        }
        TicketGroup group = groupRepository.findLockedByGroupCode(parsed.normalizedCode())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Billet de groupe introuvable"));
        verifyEntryAccess(group.getEventId(), principal);

        List<Ticket> tickets = ticketRepository.findLockedByBookingIdAndEventId(
                group.getBookingId(), group.getEventId());
        List<Ticket> remaining = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.ISSUED)
                .toList();
        if (remaining.isEmpty()) {
            throw new TicketStateConflict("Aucune entrée restante pour ce groupe");
        }

        List<Ticket> toValidate = effectiveMode == EntryMode.GROUP_ALL
                ? remaining
                : List.of(remaining.get(0));
        for (Ticket ticket : toValidate) {
            ticket.validate(now);
        }
        ticketRepository.saveAll(toValidate);

        int consumed = toValidate.size();
        int remainingAfter = remaining.size() - consumed;
        String eventTitle = tickets.get(0).getEventTitle();
        String tierSummary = summarizeTiers(toValidate);

        EntryValidation audit = auditRepository.save(new EntryValidation(
                key, group.getEventId(), group.getBookingId(), group.getId(),
                actorSub, actorName, effectiveMode.name(), consumed, remainingAfter,
                eventTitle, tierSummary, now));

        log.info("Entry validated: eventId={}, mode={}, consumed={}, remaining={}, actorSub={}",
                group.getEventId(), effectiveMode, consumed, remainingAfter, actorSub);
        return new EntryValidationResponse(
                audit.getMode(), audit.getEventId(), audit.getEventTitle(),
                audit.getTicketTierName(), consumed, remainingAfter, now, false);
    }

    @Transactional(readOnly = true)
    public List<EntryAuditRow> listAuditForEvent(Long eventId, Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (!hasRole(principal, "ADMIN")) {
            if (!hasRole(principal, "ORGANIZER")) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN);
            }
            verifyOwnership(eventId, principal);
        }
        return auditRepository.findTop50ByEventIdOrderByValidatedAtDesc(eventId).stream()
                .map(row -> new EntryAuditRow(
                        row.getId(), row.getMode(), row.getConsumedCount(),
                        row.getRemainingAfter(), row.getTicketTierName(),
                        row.getActorName(), row.getValidatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public EntryEventStats getStatsForEvent(Long eventId, Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (!hasRole(principal, "ADMIN")) {
            requireEntryRole(principal);
            verifyEntryAccess(eventId, principal);
        }
        List<Ticket> tickets = ticketRepository.findByEventId(eventId);
        int issued = 0;
        int validated = 0;
        int cancelled = 0;
        for (Ticket ticket : tickets) {
            switch (ticket.getStatus()) {
                case ISSUED -> issued++;
                case VALIDATED -> validated++;
                case CANCELLED -> cancelled++;
            }
        }
        int activeTotal = issued + validated;
        int recentScans = auditRepository.findTop50ByEventIdOrderByValidatedAtDesc(eventId).size();
        return new EntryEventStats(eventId, activeTotal, validated, issued, cancelled, recentScans);
    }

    /**
     * Generates or returns distinct opaque group QR codes for a customer's multi-ticket bookings.
     */
    @Transactional
    public List<TicketGroupResponse> getOrCreateGroupsForCustomer(Long customerId) {
        List<Ticket> allTickets = ticketRepository.findByCustomerId(customerId);
        Map<String, List<Ticket>> byBookingEvent = allTickets.stream()
                .collect(Collectors.groupingBy(
                        t -> t.getBookingId() + ":" + t.getEventId(),
                        LinkedHashMap::new,
                        Collectors.toList()));

        List<TicketGroupResponse> result = new ArrayList<>();
        for (List<Ticket> groupTickets : byBookingEvent.values()) {
            if (groupTickets.size() < 2) {
                continue;
            }
            Ticket first = groupTickets.get(0);
            TicketGroup group = groupRepository.findByBookingIdAndEventId(first.getBookingId(), first.getEventId())
                    .orElseGet(() -> groupRepository.save(new TicketGroup(
                            first.getBookingId(), first.getEventId(), customerId)));
            int total = groupTickets.size();
            int remaining = (int) groupTickets.stream().filter(t -> t.getStatus() == TicketStatus.ISSUED).count();
            int validated = (int) groupTickets.stream().filter(t -> t.getStatus() == TicketStatus.VALIDATED).count();
            int cancelled = (int) groupTickets.stream().filter(t -> t.getStatus() == TicketStatus.CANCELLED).count();
            String qrDataUrl = remaining > 0
                    ? qrCodeService.generateQRCode("GROUP:" + group.getGroupCode())
                    : null;
            result.add(new TicketGroupResponse(
                    group.getId(), group.getGroupCode(), group.getBookingId(), group.getEventId(),
                    first.getEventTitle(), summarizeTiers(groupTickets),
                    total, remaining, validated, cancelled, qrDataUrl));
        }
        return result;
    }

    public void verifyEntryAccess(Long eventId, Jwt principal) {
        try {
            events.get().uri("/api/v1/management/events/{id}/entry-access", eventId)
                    .headers(headers -> headers.setBearerAuth(principal.getTokenValue()))
                    .retrieve().toBodilessEntity();
        } catch (RestClientResponseException error) {
            throw new ResponseStatusException(error.getStatusCode().is4xxClientError()
                    ? HttpStatus.FORBIDDEN : HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    private void verifyOwnership(Long eventId, Jwt principal) {
        try {
            events.get().uri("/api/v1/management/events/{id}/ownership", eventId)
                    .headers(headers -> headers.setBearerAuth(principal.getTokenValue()))
                    .retrieve().toBodilessEntity();
        } catch (RestClientResponseException error) {
            throw new ResponseStatusException(error.getStatusCode().is4xxClientError()
                    ? HttpStatus.FORBIDDEN : HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    private EntryLookupResponse buildGroupLookup(TicketGroup group, List<Ticket> tickets) {
        int total = tickets.size();
        int remaining = (int) tickets.stream().filter(t -> t.getStatus() == TicketStatus.ISSUED).count();
        int validated = (int) tickets.stream().filter(t -> t.getStatus() == TicketStatus.VALIDATED).count();
        int cancelled = (int) tickets.stream().filter(t -> t.getStatus() == TicketStatus.CANCELLED).count();
        String status;
        String message;
        if (remaining == total) {
            status = "ISSUED";
            message = "Billet de groupe valide · " + remaining + " entrées restantes sur " + total;
        } else if (remaining > 0) {
            status = "PARTIALLY_USED";
            message = "Groupe partiellement entré · " + remaining + " restantes sur " + total;
        } else if (validated > 0) {
            status = "EXHAUSTED";
            message = "Toutes les entrées du groupe ont déjà été validées (" + validated + "/" + total + ")";
        } else {
            status = "CANCELLED";
            message = "Tous les billets de ce groupe sont annulés";
        }
        Instant lastValidated = tickets.stream()
                .map(Ticket::getValidatedAt)
                .filter(java.util.Objects::nonNull)
                .max(Instant::compareTo)
                .orElse(null);
        return new EntryLookupResponse(
                "GROUP", group.getEventId(), tickets.get(0).getEventTitle(),
                summarizeTiers(tickets), status,
                total, remaining, validated, cancelled,
                remaining > 0, remaining > 1, message, lastValidated);
    }

    private static String summarizeTiers(List<Ticket> tickets) {
        Map<String, Long> counts = tickets.stream()
                .collect(Collectors.groupingBy(
                        t -> t.getTicketTierName() == null ? "Entrée" : t.getTicketTierName(),
                        LinkedHashMap::new,
                        Collectors.counting()));
        return counts.entrySet().stream()
                .map(e -> e.getValue() > 1 ? e.getValue() + "× " + e.getKey() : e.getKey())
                .collect(Collectors.joining(", "));
    }

    private static void requireEntryRole(Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (!hasRole(principal, "ORGANIZER") && !hasRole(principal, "ENTRY_AGENT")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private static boolean hasRole(Jwt principal, String role) {
        Map<String, Object> realmAccess = principal.getClaimAsMap("realm_access");
        return realmAccess != null
                && realmAccess.get("roles") instanceof Collection<?> roles
                && roles.contains(role);
    }

    private static String resolveActorName(Jwt principal) {
        String preferred = principal.getClaimAsString("preferred_username");
        if (preferred != null && !preferred.isBlank()) {
            return preferred;
        }
        String name = principal.getClaimAsString("name");
        return name != null && !name.isBlank() ? name : "agent";
    }

    public enum CodeType { INDIVIDUAL, GROUP }
    public enum EntryMode { INDIVIDUAL, GROUP_ONE, GROUP_ALL }

    public record ParsedCode(CodeType type, String normalizedCode) {}

    public record EntryLookupResponse(
            String type,
            Long eventId,
            String eventTitle,
            String tierSummary,
            String status,
            int totalPlaces,
            int remainingPlaces,
            int validatedPlaces,
            int cancelledPlaces,
            boolean canValidateOne,
            boolean canValidateAll,
            String message,
            Instant lastValidatedAt) {}

    public record EntryValidationResponse(
            String mode,
            Long eventId,
            String eventTitle,
            String tierSummary,
            int consumedCount,
            int remainingAfter,
            Instant validatedAt,
            boolean replayed) {}

    public record EntryAuditRow(
            Long id,
            String mode,
            int consumedCount,
            int remainingAfter,
            String tierSummary,
            String actorName,
            Instant validatedAt) {}

    public record EntryEventStats(
            Long eventId,
            int totalActiveTickets,
            int validatedCount,
            int remainingCount,
            int cancelledCount,
            int recentScansCount) {}

    public record TicketGroupResponse(
            Long id,
            String groupCode,
            Long bookingId,
            Long eventId,
            String eventTitle,
            String tierSummary,
            int totalPlaces,
            int remainingPlaces,
            int validatedPlaces,
            int cancelledPlaces,
            String qrCodeData) {}
}
