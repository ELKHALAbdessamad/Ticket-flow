package com.ticketflow.adminservice.service;

import com.ticketflow.adminservice.model.AuditLog;
import com.ticketflow.adminservice.model.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public AuditLog logAction(String action, String resource, String resourceId, String resourceName, String actor) {
        AuditLog log = new AuditLog(action, resource, resourceId, resourceName, actor);
        return auditLogRepository.save(log);
    }

    public AuditLog logActionWithDetails(String action, String resource, String resourceId, String resourceName, String actor, String details) {
        AuditLog log = new AuditLog(action, resource, resourceId, resourceName, actor);
        log.setDetails(details);
        return auditLogRepository.save(log);
    }

    public void logFailure(String action, String resource, String resourceId, String resourceName, String actor, String reason) {
        AuditLog log = new AuditLog(action, resource, resourceId, resourceName, actor);
        log.setStatus("FAILURE");
        log.setDetails(reason);
        auditLogRepository.save(log);
    }

    public Page<AuditLog> getAllLogs(Pageable pageable) {
        return auditLogRepository.findAll(pageable);
    }

    public Page<AuditLog> filterByAction(String action, Pageable pageable) {
        return auditLogRepository.findByAction(action, pageable);
    }

    public Page<AuditLog> filterByResource(String resource, Pageable pageable) {
        return auditLogRepository.findByResource(resource, pageable);
    }

    public Page<AuditLog> filterByStatus(String status, Pageable pageable) {
        return auditLogRepository.findByStatus(status, pageable);
    }

    public Page<AuditLog> filterByActor(String actor, Pageable pageable) {
        return auditLogRepository.findByActor(actor, pageable);
    }

    public Page<AuditLog> searchByResourceName(String query, Pageable pageable) {
        return auditLogRepository.findByResourceNameContainingIgnoreCase(query, pageable);
    }

    public Page<AuditLog> filterByDateRange(LocalDateTime start, LocalDateTime end, Pageable pageable) {
        return auditLogRepository.findByTimestampBetween(start, end, pageable);
    }
}
