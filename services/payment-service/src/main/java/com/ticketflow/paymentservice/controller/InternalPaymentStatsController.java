package com.ticketflow.paymentservice.controller;

import com.ticketflow.paymentservice.entities.PaymentStatus;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal-only statistics endpoint (not routed via API Gateway).
 * Consumed by admin-service after ADMIN JWT verification.
 */
@RestController
@RequestMapping("/api/v1/internal/payments")
public class InternalPaymentStatsController {

    private final PaymentRepository paymentRepository;

    public InternalPaymentStatsController(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    @GetMapping("/statistics")
    @Transactional(readOnly = true)
    public PaymentStatistics statistics() {
        long pending = paymentRepository.countByStatus(PaymentStatus.PENDING);
        long processing = paymentRepository.countByStatus(PaymentStatus.PROCESSING);
        long succeeded = paymentRepository.countByStatus(PaymentStatus.SUCCESS);
        long failed = paymentRepository.countByStatus(PaymentStatus.FAILED);
        long refunded = paymentRepository.countByStatus(PaymentStatus.REFUNDED);
        long total = pending + processing + succeeded + failed + refunded;
        List<CurrencyAmount> revenue = paymentRepository.sumTotalsByCurrencyAndStatus(PaymentStatus.SUCCESS).stream()
                .map(row -> new CurrencyAmount(row.getCurrency(), row.getTotal() == null ? BigDecimal.ZERO : row.getTotal()))
                .toList();
        return new PaymentStatistics(total, succeeded, pending, processing, failed, refunded, revenue, Instant.now());
    }

    public record CurrencyAmount(String currency, BigDecimal amount) {}

    public record PaymentStatistics(
            long totalPayments,
            long successfulPayments,
            long pendingPayments,
            long processingPayments,
            long failedPayments,
            long refundedPayments,
            List<CurrencyAmount> successfulRevenue,
            Instant generatedAt) {}
}
