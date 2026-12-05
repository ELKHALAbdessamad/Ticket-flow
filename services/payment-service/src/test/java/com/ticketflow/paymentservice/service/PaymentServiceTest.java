package com.ticketflow.paymentservice.service;

import com.ticketflow.paymentservice.client.BookingServiceClient;
import com.ticketflow.paymentservice.dto.*;
import com.ticketflow.paymentservice.entities.Payment;
import com.ticketflow.paymentservice.entities.PaymentMethod;
import com.ticketflow.paymentservice.entities.PaymentStatus;
import com.ticketflow.paymentservice.exceptions.PaymentException;
import com.ticketflow.paymentservice.repository.PaymentAttemptRepository;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private PaymentAttemptRepository attemptRepository;

    @Mock
    private BookingServiceClient bookingServiceClient;

    @Mock
    private PaymentGatewaySimulator gatewaySimulator;

    @InjectMocks
    private PaymentService paymentService;

    private PaymentRequest validPaymentRequest;
    private Payment testPayment;
    private BookingResponse validBooking;

    @BeforeEach
    void setUp() {
        validPaymentRequest = new PaymentRequest(
                1L,
                1L,
                new BigDecimal("150.00"),
                "EUR",
                PaymentMethod.CREDIT_CARD,
                "test-idempotency-key-123",
                null
        );

        testPayment = new Payment(
                1L,
                1L,
                new BigDecimal("150.00"),
                "EUR",
                PaymentMethod.CREDIT_CARD,
                "test-idempotency-key-123"
        );

        validBooking = new BookingResponse(
                1L,
                1L,
                1L,
                "PENDING_PAYMENT",
                new BigDecimal("150.00"),
                "EUR", Instant.now().plusSeconds(60)
        );
    }

    @Test
    void createPayment_ShouldCreateNewPayment_WhenValid() {
        // Given
        when(paymentRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
        when(bookingServiceClient.getBooking(any())).thenReturn(validBooking);
        when(paymentRepository.save(any(Payment.class))).thenReturn(testPayment);

        // When
        PaymentResponse response = paymentService.createPayment(validPaymentRequest);

        // Then
        assertNotNull(response);
        assertEquals(PaymentStatus.PENDING, response.status());
        assertEquals(validPaymentRequest.amount(), response.amount());
        verify(paymentRepository).save(any(Payment.class));
    }

    @Test
    void createPayment_ShouldReturnExistingPayment_WhenIdempotencyKeyExists() {
        // Given
        when(paymentRepository.findByIdempotencyKey(any())).thenReturn(Optional.of(testPayment));

        // When
        PaymentResponse response = paymentService.createPayment(validPaymentRequest);

        // Then
        assertNotNull(response);
        verify(paymentRepository, never()).save(any());
        verify(bookingServiceClient, never()).getBooking(any());
    }

    @Test
    void createPayment_ShouldThrowException_WhenAmountMismatch() {
        // Given
        when(paymentRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
        var mismatchedBooking = new BookingResponse(
                1L, 1L, 1L, "PENDING_PAYMENT",
                new BigDecimal("200.00"), // Different amount
                "EUR", Instant.now().plusSeconds(60)
        );
        when(bookingServiceClient.getBooking(any())).thenReturn(mismatchedBooking);

        // When & Then
        assertThrows(PaymentException.class, () -> {
            paymentService.createPayment(validPaymentRequest);
        });
    }

    @Test
    void rejectsExpiredBookingBeforeSavingPayment() {
        when(paymentRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
        when(bookingServiceClient.getBooking(any())).thenReturn(new BookingResponse(
                1L, 1L, 1L, "PENDING_PAYMENT", new BigDecimal("150.00"), "EUR",
                Instant.now().minusSeconds(1)));

        assertThrows(PaymentException.class, () -> paymentService.createPayment(validPaymentRequest));
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void processPayment_ShouldMarkSuccessful_WhenGatewayApproves() {
        // Given
        when(paymentRepository.findLockedByReference(any())).thenReturn(Optional.of(testPayment));
        when(attemptRepository.countByPaymentId(any())).thenReturn(0);
        when(paymentRepository.save(any())).thenReturn(testPayment);
        
        var successResult = new PaymentGatewaySimulator.PaymentGatewayResult(
                true,
                "TXN-123",
                null,
                null,
                "{\"status\":\"approved\"}"
        );
        when(gatewaySimulator.processPayment(any(), any(), any())).thenReturn(successResult);

        // When
        PaymentResponse response = paymentService.processPayment(testPayment.getPaymentReference());

        // Then
        assertNotNull(response);
        verify(attemptRepository).save(any());
        verify(paymentRepository, atLeast(2)).save(any());
    }

    @Test
    void processPayment_ShouldThrowException_WhenMaxAttemptsReached() {
        // Given
        when(paymentRepository.findLockedByReference(any())).thenReturn(Optional.of(testPayment));
        when(attemptRepository.countByPaymentId(any())).thenReturn(3);

        // When & Then
        assertThrows(PaymentException.class, () -> {
            paymentService.processPayment(testPayment.getPaymentReference());
        });
    }

    @Test
    void getPaymentByReference_ShouldReturnPayment_WhenExists() {
        // Given
        when(paymentRepository.findByPaymentReference(any())).thenReturn(Optional.of(testPayment));

        // When
        PaymentResponse response = paymentService.getPaymentByReference("test-reference");

        // Then
        assertNotNull(response);
        assertEquals(testPayment.getAmount(), response.amount());
    }

    @Test
    void getPaymentByReference_ShouldThrowException_WhenNotFound() {
        // Given
        when(paymentRepository.findByPaymentReference(any())).thenReturn(Optional.empty());

        // When & Then
        assertThrows(PaymentException.class, () -> {
            paymentService.getPaymentByReference("non-existent");
        });
    }
}
