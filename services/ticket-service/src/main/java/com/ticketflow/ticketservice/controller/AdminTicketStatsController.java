package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.repository.TicketGroupRepository;
import com.ticketflow.ticketservice.repository.TicketRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/tickets")
public class AdminTicketStatsController {

    private final TicketRepository ticketRepository;
    private final TicketGroupRepository groupRepository;

    public AdminTicketStatsController(TicketRepository ticketRepository,
                                      TicketGroupRepository groupRepository) {
        this.ticketRepository = ticketRepository;
        this.groupRepository = groupRepository;
    }

    @GetMapping("/statistics")
    @Transactional(readOnly = true)
    public TicketStatistics statistics(@AuthenticationPrincipal Jwt principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        Map<String, Object> realm = principal.getClaimAsMap("realm_access");
        if (realm == null || !(realm.get("roles") instanceof Collection<?> roles)
                || !roles.contains("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        long issued = ticketRepository.countByStatus(TicketStatus.ISSUED);
        long validated = ticketRepository.countByStatus(TicketStatus.VALIDATED);
        long cancelled = ticketRepository.countByStatus(TicketStatus.CANCELLED);
        long total = issued + validated + cancelled;
        long activeGroups = groupRepository.count();
        return new TicketStatistics(total, issued, validated, cancelled, activeGroups, Instant.now());
    }

    public record TicketStatistics(
            long totalTickets,
            long issuedTickets,
            long validatedTickets,
            long cancelledTickets,
            long activeGroups,
            Instant generatedAt) {}
}
