package com.ticketflow.paymentservice.entities;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "payment_attempts")
public class PaymentAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_id", nullable = false)
    private Payment payment;

    @Column(nullable = false)
    private Integer attemptNumber;

    @Column(nullable = false, length = 20)
    private String status; // SUCCESS, FAILED, ERROR

    @Column(length = 100)
    private String gatewayTransactionId;

    @Column(length = 500)
    private String errorMessage;

    @Column(length = 50)
    private String errorCode;

    @Column(nullable = false)
    private Instant attemptedAt;

    @Column(columnDefinition = "TEXT")
    private String gatewayResponse;

    protected PaymentAttempt() {
    }

    public PaymentAttempt(Payment payment, Integer attemptNumber, Instant attemptedAt) {
        this.payment = payment;
        this.attemptNumber = attemptNumber;
        this.attemptedAt = attemptedAt;
    }

    public void markSuccess(String gatewayTransactionId, String gatewayResponse) {
        this.status = "SUCCESS";
        this.gatewayTransactionId = gatewayTransactionId;
        this.gatewayResponse = gatewayResponse;
    }

    public void markFailed(String errorCode, String errorMessage, String gatewayResponse) {
        this.status = "FAILED";
        this.errorCode = errorCode;
        this.errorMessage = errorMessage;
        this.gatewayResponse = gatewayResponse;
    }

    // Getters and Setters
    public Long getId() { return id; }
    
    public Payment getPayment() { return payment; }
    public void setPayment(Payment payment) { this.payment = payment; }
    
    public Integer getAttemptNumber() { return attemptNumber; }
    public void setAttemptNumber(Integer attemptNumber) { this.attemptNumber = attemptNumber; }
    
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    
    public String getGatewayTransactionId() { return gatewayTransactionId; }
    public void setGatewayTransactionId(String gatewayTransactionId) { 
        this.gatewayTransactionId = gatewayTransactionId; 
    }
    
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    
    public String getErrorCode() { return errorCode; }
    public void setErrorCode(String errorCode) { this.errorCode = errorCode; }
    
    public Instant getAttemptedAt() { return attemptedAt; }
    public void setAttemptedAt(Instant attemptedAt) { this.attemptedAt = attemptedAt; }
    
    public String getGatewayResponse() { return gatewayResponse; }
    public void setGatewayResponse(String gatewayResponse) { 
        this.gatewayResponse = gatewayResponse; 
    }
}
