package com.ticketflow.paymentservice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Random;
import java.util.UUID;

@Service
public class PaymentGatewaySimulator {

    private static final Logger log = LoggerFactory.getLogger(PaymentGatewaySimulator.class);
    private final Random random;
    private final boolean deterministicMode;

    public PaymentGatewaySimulator(@Value("${payment.gateway.deterministic:false}") boolean deterministicMode) {
        this.deterministicMode = deterministicMode;
        this.random = deterministicMode ? new Random(42) : new Random();
    }

    /**
     * Simulates a payment gateway call.
     * 
     * Simulation rules:
     * - 85% success rate (or deterministic based on card token in test mode)
     * - Random processing delay (100-500ms, 0ms in deterministic mode)
     * - Various error codes for failures
     */
    public PaymentGatewayResult processPayment(BigDecimal amount, String currency, String cardToken) {
        log.debug("Simulating payment gateway call for amount {} {}", amount, currency);

        try {
            if (!deterministicMode) {
                // Simulate network delay
                Thread.sleep(100 + random.nextInt(400));
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }

        // In deterministic mode, success depends on card token
        boolean success;
        if (deterministicMode) {
            // Test cards: "CARD-SUCCESS" always succeeds, "CARD-FAIL" always fails
            success = cardToken != null && cardToken.contains("SUCCESS");
        } else {
            // Simulate 85% success rate
            success = random.nextInt(100) < 85;
        }

        if (success) {
            String transactionId = "TXN-" + UUID.randomUUID().toString();
            String response = String.format(
                    "{\"status\":\"approved\",\"transaction_id\":\"%s\",\"amount\":\"%s\",\"currency\":\"%s\"}",
                    transactionId, amount, currency
            );
            
            log.info("Payment gateway simulation: SUCCESS - {}", transactionId);
            return new PaymentGatewayResult(true, transactionId, null, null, response);
        } else {
            // Simulate different error types
            String[] errorCodes = {
                    "INSUFFICIENT_FUNDS",
                    "CARD_DECLINED",
                    "EXPIRED_CARD",
                    "INVALID_CVV",
                    "GATEWAY_TIMEOUT"
            };
            String[] errorMessages = {
                    "Insufficient funds in account",
                    "Card was declined by issuing bank",
                    "Card has expired",
                    "Invalid CVV code provided",
                    "Gateway timeout - please try again"
            };
            
            int errorIndex = deterministicMode ? 0 : random.nextInt(errorCodes.length);
            String errorCode = errorCodes[errorIndex];
            String errorMessage = errorMessages[errorIndex];
            String response = String.format(
                    "{\"status\":\"declined\",\"error_code\":\"%s\",\"error_message\":\"%s\"}",
                    errorCode, errorMessage
            );
            
            log.warn("Payment gateway simulation: FAILURE - {} - {}", errorCode, errorMessage);
            return new PaymentGatewayResult(false, null, errorCode, errorMessage, response);
        }
    }

    public record PaymentGatewayResult(
            boolean success,
            String transactionId,
            String errorCode,
            String errorMessage,
            String gatewayResponse
    ) {
    }
}
