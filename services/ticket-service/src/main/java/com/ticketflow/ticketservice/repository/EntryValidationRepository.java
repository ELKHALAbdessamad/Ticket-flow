package com.ticketflow.ticketservice.repository;

import com.ticketflow.ticketservice.entity.EntryValidation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EntryValidationRepository extends JpaRepository<EntryValidation, Long> {
    Optional<EntryValidation> findByIdempotencyKey(String idempotencyKey);
    List<EntryValidation> findTop50ByEventIdOrderByValidatedAtDesc(Long eventId);
}
