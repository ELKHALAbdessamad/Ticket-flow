package com.ticketflow.paymentservice.controller;

import com.ticketflow.paymentservice.dto.PaymentResponse;
import com.ticketflow.paymentservice.dto.PaymentWebhookRequest;
import com.ticketflow.paymentservice.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/webhooks/payments")
@Tag(name = "Payment Webhook", description = "Payment gateway webhook endpoints")
public class WebhookController {

    private static final Logger log = LoggerFactory.getLogger(WebhookController.class);
    private final PaymentService paymentService;

    public WebhookController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping
    @Operation(summary = "Handle payment gateway webhook", 
               description = "Receives payment status updates from the payment gateway")
    public ResponseEntity<PaymentResponse> handleWebhook(
            @Valid @RequestBody PaymentWebhookRequest request,
            @RequestHeader(value = "X-Gateway-Signature", required = false) String signature) {
        
        log.info("Received webhook for payment {} with event type {}", 
                request.paymentReference(), request.eventType());
        
        // In production, verify the webhook signature here
        // validateSignature(request, signature);
        
        var response = paymentService.handleWebhook(request);
        return ResponseEntity.ok(response);
    }
}
