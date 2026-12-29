package com.ticketflow.adminservice.controller;

import com.ticketflow.adminservice.model.AuditLog;
import com.ticketflow.adminservice.model.ServiceHealth;
import com.ticketflow.adminservice.service.AuditService;
import com.ticketflow.adminservice.service.OverviewService;
import com.ticketflow.adminservice.service.SupervisionService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@CrossOrigin(origins = "*")
public class AdminController {
    private final SupervisionService supervisionService;
    private final AuditService auditService;
    private final OverviewService overviewService;

    public AdminController(SupervisionService supervisionService, AuditService auditService, OverviewService overviewService) {
        this.supervisionService = supervisionService;
        this.auditService = auditService;
        this.overviewService = overviewService;
    }

    // ======== GLOBAL OVERVIEW ========

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> getOverview(Authentication auth) {
        String token = (auth != null && auth.getPrincipal() instanceof Jwt jwt) ? jwt.getTokenValue() : null;
        return ResponseEntity.ok(overviewService.collect(token));
    }

    // ======== SUPERVISION ========

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> checkHealth() {
        List<ServiceHealth> services = supervisionService.checkAllServices();
        return ResponseEntity.ok(Map.of(
            "timestamp", java.time.LocalDateTime.now(),
            "services", services
        ));
    }

    @GetMapping("/health/cached")
    public ResponseEntity<Map<String, Object>> getCachedHealth() {
        List<ServiceHealth> services = supervisionService.getCachedHealth();
        return ResponseEntity.ok(Map.of(
            "timestamp", java.time.LocalDateTime.now(),
            "services", services
        ));
    }

    // ======== AUDIT LOGS ========

    @GetMapping("/audit-logs")
    public ResponseEntity<Page<AuditLog>> getAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String resource,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search) {

        PageRequest pageable = PageRequest.of(page, size);
        Page<AuditLog> logs;

        if (search != null && !search.isBlank()) {
            logs = auditService.searchByResourceName(search, pageable);
        } else if (action != null && !action.isBlank()) {
            logs = auditService.filterByAction(action, pageable);
        } else if (resource != null && !resource.isBlank()) {
            logs = auditService.filterByResource(resource, pageable);
        } else if (status != null && !status.isBlank()) {
            logs = auditService.filterByStatus(status, pageable);
        } else {
            logs = auditService.getAllLogs(pageable);
        }

        return ResponseEntity.ok(logs);
    }

    @PostMapping("/audit-logs")
    public ResponseEntity<AuditLog> createAuditLog(
            @RequestBody Map<String, String> request,
            Authentication auth) {
        
        String actor = extractUserId(auth);
        AuditLog log = auditService.logActionWithDetails(
            request.get("action"),
            request.get("resource"),
            request.get("resourceId"),
            request.get("resourceName"),
            actor,
            request.get("details")
        );

        return ResponseEntity.ok(log);
    }

    private String extractUserId(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof Jwt) {
            Jwt jwt = (Jwt) auth.getPrincipal();
            return jwt.getClaimAsString("email");
        }
        return "unknown";
    }
}
