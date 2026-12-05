package com.ticketflow.paymentservice.repository;

import com.ticketflow.paymentservice.entities.PaymentAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PaymentAttemptRepository extends JpaRepository<PaymentAttempt, Long> {
    
    List<PaymentAttempt> findByPaymentIdOrderByAttemptedAtDesc(Long paymentId);
    
    int countByPaymentId(Long paymentId);
}
