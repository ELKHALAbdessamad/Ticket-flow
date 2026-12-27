package com.ticketflow.eventservice.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(name = "event_entry_agents", uniqueConstraints = {
    @UniqueConstraint(name = "uq_event_entry_agent", columnNames = {"event_id", "agent_sub"})
})
public class EventEntryAgent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "agent_sub", nullable = false, length = 100)
    private String agentSub;

    @Column(name = "agent_username", nullable = false, length = 150)
    private String agentUsername;

    @Column(name = "agent_email", length = 255)
    private String agentEmail;

    @Column(name = "assigned_by_sub", nullable = false, length = 100)
    private String assignedBySub;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    protected EventEntryAgent() {
    }

    public EventEntryAgent(Long eventId, String agentSub, String agentUsername,
                           String agentEmail, String assignedBySub) {
        this.eventId = eventId;
        this.agentSub = agentSub;
        this.agentUsername = agentUsername;
        this.agentEmail = agentEmail;
        this.assignedBySub = assignedBySub;
        this.assignedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getEventId() { return eventId; }
    public String getAgentSub() { return agentSub; }
    public String getAgentUsername() { return agentUsername; }
    public String getAgentEmail() { return agentEmail; }
    public String getAssignedBySub() { return assignedBySub; }
    public Instant getAssignedAt() { return assignedAt; }
}
