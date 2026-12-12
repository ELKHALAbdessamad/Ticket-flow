package com.ticketflow.adminservice.model;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    Page<AuditLog> findByAction(String action, Pageable pageable);
    Page<AuditLog> findByResource(String resource, Pageable pageable);
    Page<AuditLog> findByStatus(String status, Pageable pageable);
    Page<AuditLog> findByActor(String actor, Pageable pageable);
    Page<AuditLog> findByResourceNameContainingIgnoreCase(String resourceName, Pageable pageable);
    Page<AuditLog> findByTimestampBetween(LocalDateTime start, LocalDateTime end, Pageable pageable);
}
