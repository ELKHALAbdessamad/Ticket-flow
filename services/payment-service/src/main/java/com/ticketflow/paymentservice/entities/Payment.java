package com.ticketflow.paymentservice.entities;

import com.ticketflow.paymentservice.exceptions.PaymentException;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 36)
    private String paymentReference;

    @Column(nullable = false)
    private Long bookingId;

    @Column(nullable = false)
    private Long customerId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PaymentStatus status;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PaymentMethod method;

    @Column(length = 100)
    private String transactionId;

    @Column(length = 36)
    private String idempotencyKey;

    @OneToMany(mappedBy = "payment", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("attemptedAt DESC")
    private List<PaymentAttempt> attempts = new ArrayList<>();

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    private Instant completedAt;

    @Column(nullable = false)
    private boolean confirmationPending;

    @Column(nullable = false)
    private boolean outcomeEventPending;

    @Version
    private Long version;

    protected Payment() {
    }

    public Payment(Long bookingId, Long customerId, BigDecimal amount, String currency,
                   PaymentMethod method, String idempotencyKey) {
        this.paymentReference = UUID.randomUUID().toString();
        this.bookingId = bookingId;
        this.customerId = customerId;
        this.amount = amount;
        this.currency = currency;
        this.method = method;
        this.status = PaymentStatus.PENDING;
        this.idempotencyKey = idempotencyKey;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public void startProcessing(Instant now) {
        requireStatus(PaymentStatus.PENDING, "Only pending payments can be processed");
        this.status = PaymentStatus.PROCESSING;
        this.updatedAt = now;
    }

    public void allowRetry(Instant now) {
        requireStatus(PaymentStatus.PROCESSING, "Only processing payments can be retried");
        status = PaymentStatus.PENDING;
        updatedAt = now;
    }

    public void markSuccessful(String transactionId, Instant now) {
        requireStatus(PaymentStatus.PROCESSING, "Only processing payments can be marked successful");
        this.status = PaymentStatus.SUCCESS;
        this.confirmationPending = true;
        this.outcomeEventPending = true;
        this.transactionId = transactionId;
        this.completedAt = now;
        this.updatedAt = now;
    }

    public void markFailed(String errorMessage, Instant now) {
        if (status != PaymentStatus.PROCESSING && status != PaymentStatus.PENDING) {
            throw new PaymentException("Cannot mark payment as failed from status: " + status);
        }
        this.status = PaymentStatus.FAILED;
        this.outcomeEventPending = true;
        this.completedAt = now;
        this.updatedAt = now;
    }

    public void markRefunded(Instant now) {
        requireStatus(PaymentStatus.SUCCESS, "Only successful payments can be refunded");
        this.status = PaymentStatus.REFUNDED;
        this.updatedAt = now;
    }

    public void addAttempt(PaymentAttempt attempt) {
        attempt.setPayment(this);
        attempts.add(attempt);
    }

    private void requireStatus(PaymentStatus required, String message) {
        if (this.status != required) {
            throw new PaymentException(message + " (current: " + this.status + ")");
        }
    }

    public boolean isCompleted() {
        return status == PaymentStatus.SUCCESS || status == PaymentStatus.FAILED || status == PaymentStatus.REFUNDED;
    }

    public boolean isSuccessful() {
        return status == PaymentStatus.SUCCESS;
    }

    public boolean isConfirmationPending() { return confirmationPending; }

    public void completeConfirmation() { confirmationPending = false; }

    // Getters
    public Long getId() { return id; }
    public String getPaymentReference() { return paymentReference; }
    public Long getBookingId() { return bookingId; }
    public Long getCustomerId() { return customerId; }
    public BigDecimal getAmount() { return amount; }
    public String getCurrency() { return currency; }
    public PaymentStatus getStatus() { return status; }
    public PaymentMethod getMethod() { return method; }
    public String getTransactionId() { return transactionId; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public List<PaymentAttempt> getAttempts() { return attempts; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getCompletedAt() { return completedAt; }
}
