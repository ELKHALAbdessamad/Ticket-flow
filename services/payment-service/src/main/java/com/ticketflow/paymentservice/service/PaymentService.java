package com.ticketflow.paymentservice.service;

import com.ticketflow.paymentservice.client.BookingServiceClient;
import com.ticketflow.paymentservice.dto.*;
import com.ticketflow.paymentservice.entities.Payment;
import com.ticketflow.paymentservice.entities.PaymentAttempt;
import com.ticketflow.paymentservice.entities.PaymentStatus;
import com.ticketflow.paymentservice.exceptions.PaymentException;
import com.ticketflow.paymentservice.repository.PaymentAttemptRepository;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final int MAX_ATTEMPTS = 3;

    private final PaymentRepository paymentRepository;
    private final PaymentAttemptRepository attemptRepository;
    private final BookingServiceClient bookingServiceClient;
    private final PaymentGatewaySimulator gatewaySimulator;

    public PaymentService(PaymentRepository paymentRepository,
                          PaymentAttemptRepository attemptRepository,
                          BookingServiceClient bookingServiceClient,
                          PaymentGatewaySimulator gatewaySimulator) {
        this.paymentRepository = paymentRepository;
        this.attemptRepository = attemptRepository;
        this.bookingServiceClient = bookingServiceClient;
        this.gatewaySimulator = gatewaySimulator;
    }

    @Transactional
    public PaymentResponse createPayment(PaymentRequest request) {
        log.info("Creating payment for booking {} with idempotency key {}", 
                request.bookingId(), request.idempotencyKey());

        // Check idempotency - if payment already exists, return it
        var existingPayment = paymentRepository.findByIdempotencyKey(request.idempotencyKey());
        if (existingPayment.isPresent()) {
            log.info("Payment already exists for idempotency key {}", request.idempotencyKey());
            return PaymentResponse.from(existingPayment.get());
        }

        // Verify booking exists and matches amount
        verifyBooking(request);

        // Create payment entity
        var payment = new Payment(
                request.bookingId(),
                request.customerId(),
                request.amount(),
                request.currency(),
                request.method(),
                request.idempotencyKey()
        );

        payment = paymentRepository.save(payment);
        log.info("Payment created with reference {}", payment.getPaymentReference());

        return PaymentResponse.from(payment);
    }

    @Transactional
    public PaymentResponse processPayment(String paymentReference) {
        log.info("Processing payment {}", paymentReference);

        var payment = paymentRepository.findLockedByReference(paymentReference)
                .orElseThrow(() -> new PaymentException("Payment not found: " + paymentReference));

        if (payment.isCompleted()) {
            log.info("Payment {} is already completed with status {}", 
                    paymentReference, payment.getStatus());
            return PaymentResponse.from(payment);
        }

        // Check if max attempts reached
        int attemptCount = attemptRepository.countByPaymentId(payment.getId());
        if (attemptCount >= MAX_ATTEMPTS) {
            payment.markFailed("Maximum payment attempts exceeded", Instant.now());
            paymentRepository.save(payment);
            throw new PaymentException("Maximum payment attempts exceeded for payment: " + paymentReference);
        }

        // Start processing
        payment.startProcessing(Instant.now());
        payment = paymentRepository.save(payment);

        // Create attempt record
        var attempt = new PaymentAttempt(payment, attemptCount + 1, Instant.now());
        payment.addAttempt(attempt);

        try {
            // Simulate payment gateway call
            var gatewayResult = gatewaySimulator.processPayment(
                    payment.getAmount(),
                    payment.getCurrency(),
                    "CARD-XXXX" // In real scenario, use card details
            );

            if (gatewayResult.success()) {
                // Payment successful
                attempt.markSuccess(gatewayResult.transactionId(), gatewayResult.gatewayResponse());
                payment.markSuccessful(gatewayResult.transactionId(), Instant.now());
                
                attemptRepository.save(attempt);
                payment = paymentRepository.save(payment);

                log.info("Payment {} processed successfully with transaction {}", 
                        paymentReference, gatewayResult.transactionId());
            } else {
                // Payment failed
                attempt.markFailed(gatewayResult.errorCode(), gatewayResult.errorMessage(), 
                        gatewayResult.gatewayResponse());
                
                attemptRepository.save(attempt);

                // If this was the last attempt, mark payment as failed
                if (attemptCount + 1 >= MAX_ATTEMPTS) {
                    payment.markFailed(gatewayResult.errorMessage(), Instant.now());
                    payment = paymentRepository.save(payment);
                    
                    // Notify booking service of payment failure
                    notifyPaymentFailedAsync(payment.getBookingId());
                } else {
                    payment.allowRetry(Instant.now());
                }

                log.warn("Payment {} failed: {} - {}", paymentReference, 
                        gatewayResult.errorCode(), gatewayResult.errorMessage());
            }

        } catch (Exception e) {
            log.error("Error processing payment {}", paymentReference, e);
            attempt.markFailed("GATEWAY_ERROR", e.getMessage(), null);
            attemptRepository.save(attempt);
            throw new PaymentException("Failed to process payment", e);
        }

        return PaymentResponse.from(payment);
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPaymentByReference(String paymentReference) {
        var payment = paymentRepository.findByPaymentReference(paymentReference)
                .orElseThrow(() -> new PaymentException("Payment not found: " + paymentReference));
        return PaymentResponse.from(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByBookingId(Long bookingId) {
        return paymentRepository.findByBookingId(bookingId).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByCustomerId(Long customerId) {
        return paymentRepository.findByCustomerId(customerId).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @Transactional
    public PaymentResponse handleWebhook(PaymentWebhookRequest request) {
        log.info("Handling webhook for payment {} with event {}", 
                request.paymentReference(), request.eventType());

        var payment = paymentRepository.findLockedByReference(request.paymentReference())
                .orElseThrow(() -> new PaymentException("Payment not found: " + request.paymentReference()));

        if (request.success()) {
            if (!payment.isCompleted()) {
                if (payment.getStatus() == PaymentStatus.PENDING) {
                    payment.startProcessing(Instant.now());
                }
                payment.markSuccessful(request.transactionId(), Instant.now());
                payment = paymentRepository.save(payment);
            }
        } else {
            if (!payment.isCompleted()) {
                payment.markFailed(request.errorMessage(), Instant.now());
                payment = paymentRepository.save(payment);
                notifyPaymentFailedAsync(payment.getBookingId());
            }
        }

        return PaymentResponse.from(payment);
    }

    private void verifyBooking(PaymentRequest request) {
        BookingResponse booking = bookingServiceClient.getBooking(request.bookingId());
        if (booking.totalAmount().compareTo(request.amount()) != 0) {
            throw new PaymentException("Payment amount does not match booking amount");
        }
        if (!booking.customerId().equals(request.customerId())) {
            throw new PaymentException("Customer ID does not match booking");
        }
        if (!booking.currency().equals(request.currency())) {
            throw new PaymentException("Payment currency does not match booking currency");
        }
        if (!"PENDING_PAYMENT".equals(booking.status())
                || (booking.expiresAt() != null && !booking.expiresAt().isAfter(Instant.now()))) {
            throw new PaymentException("Booking is no longer payable");
        }
    }

    @CircuitBreaker(name = "booking-service")
    private void notifyPaymentFailedAsync(Long bookingId) {
        try {
            bookingServiceClient.paymentFailed(bookingId);
            log.info("Booking {} notified of payment failure", bookingId);
        } catch (Exception e) {
            log.error("Failed to notify booking {} of payment failure", bookingId, e);
            // In production, you might want to implement retry mechanism
        }
    }

    @CircuitBreaker(name = "booking-service")
    private void cancelBookingAsync(Long bookingId) {
        try {
            bookingServiceClient.cancelBooking(bookingId);
            log.info("Booking {} cancelled successfully", bookingId);
        } catch (Exception e) {
            log.error("Failed to cancel booking {}", bookingId, e);
            // In production, you might want to implement retry mechanism
        }
    }
}
