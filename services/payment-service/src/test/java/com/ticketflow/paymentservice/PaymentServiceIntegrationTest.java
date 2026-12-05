package com.ticketflow.paymentservice;

import com.ticketflow.paymentservice.dto.PaymentRequest;
import com.ticketflow.paymentservice.dto.PaymentResponse;
import com.ticketflow.paymentservice.entities.PaymentMethod;
import com.ticketflow.paymentservice.entities.PaymentStatus;
import com.ticketflow.paymentservice.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.NoOpResponseErrorHandler;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import com.ticketflow.paymentservice.client.BookingServiceClient;
import com.ticketflow.paymentservice.dto.BookingResponse;
import static org.mockito.Mockito.when;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mysql.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ActiveProfiles("test")
class PaymentServiceIntegrationTest {

    @Container
    static MySQLContainer mysql = new MySQLContainer("mysql:8.4")
            .withDatabaseName("test_payment")
            .withUsername("test")
            .withPassword("test");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", mysql::getJdbcUrl);
        registry.add("spring.datasource.username", mysql::getUsername);
        registry.add("spring.datasource.password", mysql::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
    }

    @LocalServerPort
    private int port;

    private final RestTemplate restTemplate = new RestTemplate();

    @MockitoBean
    private BookingServiceClient bookings;

    @Autowired
    private PaymentRepository paymentRepository;

    private String baseUrl;

    @BeforeEach
    void setUp() {
        baseUrl = "http://localhost:" + port + "/api/v1/payments";
        restTemplate.setErrorHandler(new NoOpResponseErrorHandler());
        when(bookings.getBooking(1L)).thenReturn(new BookingResponse(
                1L, 1L, 1L, "PENDING_PAYMENT", new BigDecimal("100"), "EUR", null));
    }

    @Test
    void createPayment_ShouldReturn201_WhenValidRequest() {
        // Given
        PaymentRequest request = new PaymentRequest(
                1L,
                1L,
                new BigDecimal("100.00"),
                "EUR",
                PaymentMethod.CREDIT_CARD,
                UUID.randomUUID().toString(),
                null
        );

        // When
        ResponseEntity<PaymentResponse> response = restTemplate.postForEntity(
                baseUrl,
                request,
                PaymentResponse.class
        );

        // Then
        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(PaymentStatus.PENDING, response.getBody().status());
        assertEquals(request.amount(), response.getBody().amount());
    }

    @Test
    void createPayment_ShouldReturnSamePayment_WhenIdempotencyKeyReused() {
        // Given
        String idempotencyKey = UUID.randomUUID().toString();
        PaymentRequest request = new PaymentRequest(
                1L,
                1L,
                new BigDecimal("100.00"),
                "EUR",
                PaymentMethod.CREDIT_CARD,
                idempotencyKey,
                null
        );

        // When - First request
        ResponseEntity<PaymentResponse> firstResponse = restTemplate.postForEntity(
                baseUrl,
                request,
                PaymentResponse.class
        );

        // And - Second request with same idempotency key
        ResponseEntity<PaymentResponse> secondResponse = restTemplate.postForEntity(
                baseUrl,
                request,
                PaymentResponse.class
        );

        // Then
        assertEquals(HttpStatus.CREATED, firstResponse.getStatusCode());
        assertEquals(HttpStatus.CREATED, secondResponse.getStatusCode());
        assertEquals(
                firstResponse.getBody().paymentReference(),
                secondResponse.getBody().paymentReference()
        );
    }

    @Test
    void getPayment_ShouldReturn200_WhenPaymentExists() {
        // Given
        PaymentRequest createRequest = new PaymentRequest(
                1L,
                1L,
                new BigDecimal("100.00"),
                "EUR",
                PaymentMethod.CREDIT_CARD,
                UUID.randomUUID().toString(),
                null
        );
        
        ResponseEntity<PaymentResponse> createResponse = restTemplate.postForEntity(
                baseUrl,
                createRequest,
                PaymentResponse.class
        );
        
        String paymentReference = createResponse.getBody().paymentReference();

        // When
        ResponseEntity<PaymentResponse> getResponse = restTemplate.getForEntity(
                baseUrl + "/" + paymentReference,
                PaymentResponse.class
        );

        // Then
        assertEquals(HttpStatus.OK, getResponse.getStatusCode());
        assertNotNull(getResponse.getBody());
        assertEquals(paymentReference, getResponse.getBody().paymentReference());
    }

    @Test
    void getPayment_ShouldReturn400_WhenPaymentNotFound() {
        // When
        ResponseEntity<String> response = restTemplate.getForEntity(
                baseUrl + "/non-existent-ref",
                String.class
        );

        // Then
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void createPayment_ShouldReturn400_WhenInvalidAmount() {
        // Given
        PaymentRequest request = new PaymentRequest(
                1L,
                1L,
                new BigDecimal("-10.00"), // Invalid negative amount
                "EUR",
                PaymentMethod.CREDIT_CARD,
                UUID.randomUUID().toString(),
                null
        );

        // When
        ResponseEntity<String> response = restTemplate.postForEntity(
                baseUrl,
                request,
                String.class
        );

        // Then
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Autowired
    private com.ticketflow.paymentservice.service.BookingConfirmationWorker confirmations;

    @Test
    void retriesPersistedConfirmationWithoutReprocessingPayment() {
        var payment = recordSuccessfulPayment(21L);
        when(bookings.confirmBooking(21L))
                .thenThrow(org.mockito.Mockito.mock(feign.FeignException.ServiceUnavailable.class))
                .thenThrow(org.mockito.Mockito.mock(feign.FeignException.Conflict.class));
        when(bookings.getBooking(21L)).thenReturn(new BookingResponse(
                21L, 1L, 1L, "CONFIRMED", new BigDecimal("100"), "EUR", null));

        confirmations.deliverPendingConfirmations();
        assertTrue(paymentRepository.findById(payment.getId()).orElseThrow().isConfirmationPending());
        confirmations.deliverPendingConfirmations();
        confirmations.deliverPendingConfirmations();

        var delivered = paymentRepository.findById(payment.getId()).orElseThrow();
        assertFalse(delivered.isConfirmationPending());
        assertEquals(PaymentStatus.SUCCESS, delivered.getStatus());
        assertEquals("simulated-21", delivered.getTransactionId());
        org.mockito.Mockito.verify(bookings, org.mockito.Mockito.times(2)).confirmBooking(21L);
    }

    @Test
    void compensatesWhenBookingHasExpired() {
        var payment = recordSuccessfulPayment(22L);
        when(bookings.confirmBooking(22L))
                .thenThrow(org.mockito.Mockito.mock(feign.FeignException.Conflict.class));
        when(bookings.getBooking(22L)).thenReturn(new BookingResponse(
                22L, 1L, 1L, "EXPIRED", new BigDecimal("100"), "EUR", null));

        confirmations.deliverPendingConfirmations();

        var refunded = paymentRepository.findById(payment.getId()).orElseThrow();
        assertEquals(PaymentStatus.REFUNDED, refunded.getStatus());
        assertFalse(refunded.isConfirmationPending());
    }

    @Test
    void newApplicationContextResumesPendingConfirmation() {
        var payment = recordSuccessfulPayment(23L);
        var bookingClient = org.mockito.Mockito.mock(BookingServiceClient.class);

        try (var restarted = new org.springframework.boot.builder.SpringApplicationBuilder(PaymentServiceApplication.class)
                .web(org.springframework.boot.WebApplicationType.NONE)
                .profiles("test")
                .initializers(context -> ((org.springframework.context.support.GenericApplicationContext) context)
                        .registerBean("restartBookingClient", BookingServiceClient.class, () -> bookingClient,
                                definition -> definition.setPrimary(true)))
                .run("--spring.datasource.url=" + mysql.getJdbcUrl(),
                        "--spring.datasource.username=" + mysql.getUsername(),
                        "--spring.datasource.password=" + mysql.getPassword())) {
            restarted.getBean(com.ticketflow.paymentservice.service.BookingConfirmationWorker.class)
                    .deliverPendingConfirmations();
        }

        org.mockito.Mockito.verify(bookingClient).confirmBooking(23L);
        assertFalse(paymentRepository.findById(payment.getId()).orElseThrow().isConfirmationPending());
    }

    private com.ticketflow.paymentservice.entities.Payment recordSuccessfulPayment(long bookingId) {
        var payment = new com.ticketflow.paymentservice.entities.Payment(
                bookingId, 1L, new BigDecimal("100"), "EUR", PaymentMethod.CREDIT_CARD,
                UUID.randomUUID().toString());
        var now = java.time.Instant.now();
        payment.startProcessing(now);
        payment.markSuccessful("simulated-" + bookingId, now);
        return paymentRepository.saveAndFlush(payment);
    }
}
