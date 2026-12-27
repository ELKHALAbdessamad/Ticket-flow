package com.ticketflow.paymentservice.repository;

import com.ticketflow.paymentservice.entities.Payment;
import com.ticketflow.paymentservice.entities.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    
    Optional<Payment> findByPaymentReference(String paymentReference);
    
    Optional<Payment> findByIdempotencyKey(String idempotencyKey);
    
    List<Payment> findByBookingId(Long bookingId);
    
    List<Payment> findByCustomerId(Long customerId);
    
    List<Payment> findByStatus(PaymentStatus status);
    
    @Query("SELECT p FROM Payment p WHERE p.status = :status AND p.createdAt < :before")
    List<Payment> findStalePayments(@Param("status") PaymentStatus status, 
                                    @Param("before") Instant before);
    
    boolean existsByIdempotencyKey(String idempotencyKey);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.id = :id")
    Optional<Payment> findLockedById(Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.paymentReference = :reference")
    Optional<Payment> findLockedByReference(String reference);

    @Query("select p.id from Payment p where p.confirmationPending = true order by p.id")
    List<Long> findPendingConfirmations(org.springframework.data.domain.Pageable page);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.bookingId = :bookingId and p.status = :status and p.transactionId is not null order by p.id")
    List<Payment> findLockedByBookingIdAndStatus(Long bookingId, PaymentStatus status);

    long countByStatus(PaymentStatus status);

    @Query("select p.currency as currency, sum(p.amount) as total from Payment p where p.status = :status group by p.currency")
    List<CurrencyTotal> sumTotalsByCurrencyAndStatus(@Param("status") PaymentStatus status);

    interface CurrencyTotal {
        String getCurrency();
        java.math.BigDecimal getTotal();
    }
}
