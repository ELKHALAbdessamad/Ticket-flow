package com.ticketflow.eventservice.repository;

import com.ticketflow.eventservice.entities.TicketTypeTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TicketTypeTemplateRepository extends JpaRepository<TicketTypeTemplate, Long> {
    TicketTypeTemplate findByName(String name);
}
