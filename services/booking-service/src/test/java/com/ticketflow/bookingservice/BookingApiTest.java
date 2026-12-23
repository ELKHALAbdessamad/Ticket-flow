package com.ticketflow.bookingservice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ticketflow.bookingservice.clients.EventServiceClient;
import com.ticketflow.bookingservice.clients.dto.EventServiceEventResponse;
import com.ticketflow.bookingservice.clients.dto.EventServiceTicketTierResponse;
import com.ticketflow.bookingservice.service.BookingExpirationService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "ticketflow.booking.hold-duration=PT0.2S",
        "ticketflow.booking.expiration-scan-interval=PT1H"})
@AutoConfigureMockMvc
class BookingApiTest {

    private static final AtomicLong IDS = new AtomicLong(1000);

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    EventServiceClient events;

    @Autowired
    TestClock clock;

    @Autowired
    BookingExpirationService expirationService;

    @BeforeEach
    void setClock() {
        clock.now.set(Instant.now());
    }

    @Autowired
    org.springframework.core.env.Environment environment;

    @Test
    void loadsCircuitBreakerIgnoredExceptions() {
        assertThat(environment.getProperty(
                "resilience4j.circuitbreaker.configs.default.ignore-exceptions[0]"))
                .isEqualTo("feign.FeignException$FeignClientException");
    }

    @MockitoBean
    org.springframework.security.oauth2.jwt.JwtDecoder jwtDecoder;

    @Test
    void organizerReadsOnlyTheAuthorizedEventWithoutCustomerIdentity() throws Exception {
        long ownedEvent = prepareCatalog(5);
        long otherEvent = prepareCatalog(5);
        create(ownedEvent, ownedEvent + 100_000, 2, 42, key());
        create(otherEvent, otherEvent + 100_000, 1, 43, key());
        for (String role : List.of("ORGANIZER", "CUSTOMER")) {
            when(jwtDecoder.decode(role)).thenReturn(org.springframework.security.oauth2.jwt.Jwt.withTokenValue(role)
                    .header("alg", "RS256").subject(role)
                    .claim("realm_access", java.util.Map.of("roles", List.of(role))).build());
        }
        var denied = org.mockito.Mockito.mock(feign.FeignException.class);
        when(denied.status()).thenReturn(409);
        org.mockito.Mockito.doThrow(denied).when(events).getManagedEvent(otherEvent, "Bearer ORGANIZER");

        String url = "/api/v1/bookings/organizer/events/{eventId}";
        mockMvc.perform(get(url, ownedEvent)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(url, ownedEvent).header("Authorization", "Bearer CUSTOMER"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(url, otherEvent).header("Authorization", "Bearer ORGANIZER"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(url, ownedEvent).header("Authorization", "Bearer ORGANIZER")
                        .param("status", "PENDING_PAYMENT").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].quantity").value(2))
                .andExpect(jsonPath("$.content[0].totalAmount").value(251))
                .andExpect(jsonPath("$.content[0].customerId").doesNotExist());
        mockMvc.perform(get(url, ownedEvent).header("Authorization", "Bearer ORGANIZER")
                        .param("createdFrom", "2099-01-01T00:00:00Z"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get(url, ownedEvent).header("Authorization", "Bearer ORGANIZER")
                        .param("createdFrom", "2099-02-01T00:00:00Z")
                        .param("createdBefore", "2099-01-01T00:00:00Z"))
                .andExpect(status().isBadRequest());
    }

    private long prepareCatalog(int quantity) {
        long eventId = IDS.incrementAndGet();
        long tierId = eventId + 100_000;
        Instant start = Instant.now().plusSeconds(3600);
        when(events.getEvent(eventId)).thenReturn(new EventServiceEventResponse(eventId, "Jazz night",
                start, null, start.plusSeconds(7200), "PUBLISHED", quantity, List.of()));
        when(events.getTicketTier(eventId, tierId)).thenReturn(new EventServiceTicketTierResponse(tierId,
                "Standard", new BigDecimal("125.50"), quantity, Instant.now().minusSeconds(10),
                start.minusSeconds(30), eventId));
        return eventId;
    }

    private String request(long eventId, long tierId, int quantity, long customerId, String key) {
        return """
                {"eventId":%d,"customerId":%d,"lines":[{"ticketTierId":%d,"quantity":%d}],
                 "idempotencyKey":"%s"}
                """.formatted(eventId, customerId, tierId, quantity, key);
    }

    private String key() {
        return "booking-" + UUID.randomUUID();
    }

    private String create(long eventId, long tierId, int quantity, long customerId, String key) throws Exception {
        return mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON)
                        .content(request(eventId, tierId, quantity, customerId, key)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void createsSnapshotsIdempotentlyAndReportsPerTierStock() throws Exception {
        long eventId = prepareCatalog(5);
        long tierId = eventId + 100_000;
        String key = key();
        String body = request(eventId, tierId, 2, 42, key);

        String first = mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.lines[0].eventTitle").value("Jazz night"))
                .andExpect(jsonPath("$.lines[0].ticketTierName").value("Standard"))
                .andExpect(jsonPath("$.lines[0].unitPrice").value(125.5))
                .andExpect(jsonPath("$.totalAmount").value(251.0))
                .andReturn().getResponse().getContentAsString();

        String originalReference = com.jayway.jsonpath.JsonPath.read(first, "$.bookingReference");
        mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bookingReference").value((Object) originalReference));
        mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON)
                        .content(request(eventId, tierId, 3, 42, key)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.path").value("/api/v1/bookings"));
        mockMvc.perform(get("/api/v1/inventory/events/{eventId}/ticket-tiers/{tierId}", eventId, tierId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalQuantity").value(5))
                .andExpect(jsonPath("$.reservedQuantity").value(2))
                .andExpect(jsonPath("$.availableQuantity").value(3));
    }

    @Test
    void confirmationCancellationAndPaymentFailureMoveInventoryOnce() throws Exception {
        long eventId = prepareCatalog(4);
        long tierId = eventId + 100_000;
        String created = create(eventId, tierId, 2, 55, key());
        int id = com.jayway.jsonpath.JsonPath.read(created, "$.id");

        mockMvc.perform(patch("/api/v1/internal/bookings/{id}/confirm", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.confirmedAt").exists());
        mockMvc.perform(patch("/api/v1/internal/bookings/{id}/confirm", id))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/v1/inventory/events/{eventId}/ticket-tiers/{tierId}", eventId, tierId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reservedQuantity").value(0))
                .andExpect(jsonPath("$.soldQuantity").value(2));

        mockMvc.perform(get("/api/v1/bookings/customer/{customerId}/statistics", 55))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmedBookings").value(1))
                .andExpect(jsonPath("$.distinctBookedEvents").value(1))
                .andExpect(jsonPath("$.totalSpentByCurrency.EUR").value(251.0));

        long event2 = prepareCatalog(4);
        long tier2 = event2 + 100_000;
        int failedId = com.jayway.jsonpath.JsonPath.read(create(event2, tier2, 1, 56, key()), "$.id");
        mockMvc.perform(patch("/api/v1/internal/bookings/{id}/payment-failed", failedId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAYMENT_FAILED"));

        long event3 = prepareCatalog(2);
        long tier3 = event3 + 100_000;
        int cancelledId = com.jayway.jsonpath.JsonPath.read(create(event3, tier3, 2, 57, key()), "$.id");
        mockMvc.perform(patch("/api/v1/bookings/{id}/cancel", cancelledId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        mockMvc.perform(patch("/api/v1/bookings/{id}/cancel", cancelledId))
                .andExpect(status().isConflict());
    }

    @Test
    void expiredReservationsReleaseTheirStockAndCannotBeConfirmed() throws Exception {
        long eventId = prepareCatalog(2);
        long tierId = eventId + 100_000;
        int id = com.jayway.jsonpath.JsonPath.read(create(eventId, tierId, 1, 77, key()), "$.id");
        clock.now.updateAndGet(now -> now.plusSeconds(1));

        assertThat(expirationService.expire((long) id)).isTrue();
        mockMvc.perform(patch("/api/v1/internal/bookings/{id}/confirm", id))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/v1/bookings/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EXPIRED"));
        mockMvc.perform(get("/api/v1/inventory/events/{eventId}/ticket-tiers/{tierId}", eventId, tierId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reservedQuantity").value(0))
                .andExpect(jsonPath("$.availableQuantity").value(2));
    }

    @Test
    void rejectsUnpublishedEventsAndUnavailableTicketTiers() throws Exception {
        long eventId = IDS.incrementAndGet();
        long tierId = eventId + 100_000;
        Instant start = Instant.now().plusSeconds(3600);
        when(events.getEvent(eventId)).thenReturn(new EventServiceEventResponse(eventId, "Draft event",
                start, start, start.plusSeconds(7200), "DRAFT", 10, List.of()));
        mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON)
                        .content(request(eventId, tierId, 1, 90, key())))
                .andExpect(status().isConflict());

        long otherEvent = prepareCatalog(10);
        long otherTier = otherEvent + 100_000;
        when(events.getTicketTier(otherEvent, otherTier)).thenReturn(new EventServiceTicketTierResponse(
                otherTier, "Standard", BigDecimal.TEN, 10, Instant.now().plusSeconds(600),
                start.minusSeconds(30), otherEvent));
        mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON)
                        .content(request(otherEvent, otherTier, 1, 90, key())))
                .andExpect(status().isConflict());
    }

    @Test
    void concurrentRequestsCannotOversellAndReadRoutesReturnSnapshots() throws Exception {
        int capacity = 3;
        long eventId = prepareCatalog(capacity);
        long tierId = eventId + 100_000;
        var executor = Executors.newFixedThreadPool(8);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> attempts = new java.util.ArrayList<>();
        for (int i = 0; i < 8; i++) {
            long customerId = 1000 + i;
            attempts.add(executor.submit(() -> {
                start.await();
                return mockMvc.perform(post("/api/v1/bookings").contentType(MediaType.APPLICATION_JSON)
                                .content(request(eventId, tierId, 1, customerId, key())))
                        .andReturn().getResponse().getStatus();
            }));
        }
        start.countDown();
        int created = 0;
        for (Future<Integer> attempt : attempts) {
            int status = attempt.get();
            assertThat(status).isIn(201, 409);
            if (status == 201) {
                created++;
            }
        }
        executor.shutdown();
        assertThat(created).isEqualTo(capacity);

        mockMvc.perform(get("/api/v1/bookings/customer/{customerId}", 1000)
                        .param("page", "0").param("size", "10"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/inventory/events/{eventId}", eventId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].reservedQuantity").value(3))
                .andExpect(jsonPath("$[0].availableQuantity").value(0));
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class ClockTestConfiguration {
        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }
    }

    static class TestClock extends Clock {
        private final AtomicReference<Instant> now = new AtomicReference<>(Instant.now());

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(instant(), zone);
        }

        @Override
        public Instant instant() {
            return now.get();
        }
    }
}
