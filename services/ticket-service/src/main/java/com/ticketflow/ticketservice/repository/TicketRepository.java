package com.ticketflow.ticketservice.repository;

import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, Long> {
    
    Optional<Ticket> findByTicketCode(String ticketCode);
    
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select t from Ticket t where t.ticketCode = :code")
    Optional<Ticket> findLockedByTicketCode(String code);

    List<Ticket> findByBookingId(Long bookingId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select t from Ticket t where t.bookingId = :bookingId order by t.id")
    List<Ticket> findLockedByBookingId(Long bookingId);

    List<Ticket> findByBookingIdAndEventIdOrderById(Long bookingId, Long eventId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select t from Ticket t where t.bookingId = :bookingId and t.eventId = :eventId order by t.id")
    List<Ticket> findLockedByBookingIdAndEventId(Long bookingId, Long eventId);

    long countByStatus(TicketStatus status);
    
    List<Ticket> findByCustomerId(Long customerId);
    
    List<Ticket> findByEventId(Long eventId);
    
    List<Ticket> findByCustomerIdAndStatus(Long customerId, TicketStatus status);
    
    Optional<Ticket> findByIdempotencyKey(String idempotencyKey);
    
    boolean existsByIdempotencyKey(String idempotencyKey);
    
    long countByBookingId(Long bookingId);
}
