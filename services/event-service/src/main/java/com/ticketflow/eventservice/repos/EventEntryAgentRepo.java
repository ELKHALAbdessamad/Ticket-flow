package com.ticketflow.eventservice.repos;

import com.ticketflow.eventservice.entities.EventEntryAgent;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EventEntryAgentRepo extends JpaRepository<EventEntryAgent, Long> {
    List<EventEntryAgent> findByEventIdOrderByAssignedAtDesc(Long eventId);
    List<EventEntryAgent> findByAgentSub(String agentSub);
    Optional<EventEntryAgent> findByEventIdAndAgentSub(Long eventId, String agentSub);
    boolean existsByEventIdAndAgentSub(Long eventId, String agentSub);
    void deleteByEventIdAndAgentSub(Long eventId, String agentSub);
    long countByAgentSub(String agentSub);
}
