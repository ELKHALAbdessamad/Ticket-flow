package com.ticketflow.ticketservice.repository;

import com.ticketflow.ticketservice.entity.TicketGroup;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TicketGroupRepository extends JpaRepository<TicketGroup, Long> {
    Optional<TicketGroup> findByGroupCode(String groupCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from TicketGroup g where g.groupCode = :code")
    Optional<TicketGroup> findLockedByGroupCode(@Param("code") String code);

    Optional<TicketGroup> findByBookingIdAndEventId(Long bookingId, Long eventId);

    List<TicketGroup> findByCustomerId(Long customerId);
}
