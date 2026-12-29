package com.ticketflow.adminservice.model;

import java.time.LocalDateTime;

public record ServiceHealth(
    String name,
    String status, // UP, DOWN, UNKNOWN
    LocalDateTime lastCheck,
    String details
) {}
