package com.ticketflow.eventservice.controllers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.mockito.Mockito.when;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@SpringBootTest(properties = "eureka.client.enabled=false")
@AutoConfigureMockMvc
class EventControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    JwtDecoder jwtDecoder;

    @MockitoBean
    CustomerServiceClient customerClient;

    @BeforeEach
    void identities() {
        when(jwtDecoder.decode("catalog-admin")).thenReturn(token("catalog-admin", "ADMIN"));
        when(jwtDecoder.decode("catalog-organizer")).thenReturn(token("catalog-organizer", "ORGANIZER"));
        when(customerClient.getByEmail("organizer@example.test")).thenReturn(
                new CustomerServiceClient.CustomerDto(1L, "organizer@example.test", "Test",
                        "Organizer", true, Instant.now()));
    }

    private Jwt token(String subject, String role) {
        return Jwt.withTokenValue(subject).header("alg", "RS256").subject(subject)
                .claim("email", "organizer@example.test").claim("email_verified", true).claim("realm_access", Map.of("roles", List.of(role))).build();
    }

    @Test
    void createsEventWithSeveralTicketTypesInOneRequest() throws Exception {
        long venueId = createVenue();
        long categoryId = createCategory();
        Instant start = Instant.now().plus(30, ChronoUnit.DAYS);
        Instant salesStart = start.minus(10, ChronoUnit.DAYS);
        Instant salesEnd = start.minus(1, ChronoUnit.DAYS);
        String body = """
                {"title":"Atomic ticket types","description":"A live event","startDateTime":"%s","endDateTime":"%s",
                 "venueId":%d,"categoryId":%d,"capacity":100,"ticketTiers":[
                  {"details":{"name":"Normal","price":0,"quantity":70,"salesStartDate":"%s","salesEndDate":"%s"}},
                  {"details":{"name":"VIP","price":60,"quantity":30,"salesStartDate":"%s","salesEndDate":"%s"}}
                 ]}
                """.formatted(start, start.plus(3, ChronoUnit.HOURS), venueId, categoryId,
                salesStart, salesEnd, salesStart, salesEnd);
        String location = mockMvc.perform(post("/api/v1/events").header("Authorization", "Bearer catalog-organizer")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ticketTiers.length()").value(2))
                .andReturn().getResponse().getHeader("Location");

        String eventId = location.substring(location.lastIndexOf('/') + 1);
        mockMvc.perform(get("/api/v1/management/events/{id}", eventId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticketTiers.length()").value(2));
        mockMvc.perform(post("/api/v1/events").header("Authorization", "Bearer catalog-organizer")
                        .contentType(MediaType.APPLICATION_JSON).content(body.replace("\"capacity\":100", "\"capacity\":99")))
                .andExpect(status().isConflict());
    }


    @Test
    void managesDraftsAndOnlyPublishesEventsWithValidTicketOffers() throws Exception {
        long venueId = createVenue();
        long categoryId = createCategory();
        String title = "Event-" + UUID.randomUUID();
        Instant start = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant end = start.plus(3, ChronoUnit.HOURS);
        String eventBody = """
                {"title":"%s","description":"A live event","startDateTime":"%s","endDateTime":"%s",
                 "imageUrl":"https://example.test/event.png","venueId":%d,"categoryId":%d,"capacity":100}
                """.formatted(title, start, end, venueId, categoryId);
        String location = mockMvc.perform(post("/api/v1/events").header("Authorization", "Bearer catalog-organizer").contentType(MediaType.APPLICATION_JSON)
                        .content(eventBody))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn().getResponse().getHeader("Location");
        String eventId = location.substring(location.lastIndexOf('/') + 1);

        mockMvc.perform(get("/api/v1/events/{id}", eventId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.path").value("/api/v1/events/" + eventId));
        mockMvc.perform(get("/api/v1/management/events/{id}", eventId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.venue.city").value("Rabat"));
        mockMvc.perform(get("/api/v1/internal/events/{id}", eventId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));
        mockMvc.perform(patch("/api/v1/events/{id}/publish", eventId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/v1/events").param("size", "101"))
                .andExpect(status().isBadRequest());

        String tierBody = """
                {"name":"Standard","description":"General admission","price":150.00,"quantity":80,
                 "salesStartDate":"%s","salesEndDate":"%s"}
                """.formatted(Instant.now().minus(1, ChronoUnit.DAYS), start.minus(1, ChronoUnit.DAYS));
        String tierLocation = mockMvc.perform(post("/api/v1/events/{eventId}/ticket-tiers", eventId).header("Authorization", "Bearer catalog-organizer")
                        .contentType(MediaType.APPLICATION_JSON).content(tierBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getHeader("Location");
        String tierId = tierLocation.substring(tierLocation.lastIndexOf('/') + 1);
        mockMvc.perform(get("/api/v1/ticket-tiers/{id}", tierId))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/events/organizer/me"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/events/organizer/me").header("Authorization", "Bearer catalog-admin"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/internal/events/{eventId}/ticket-tiers/{ticketTierId}", eventId, tierId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eventId").value(Integer.parseInt(eventId)))
                .andExpect(jsonPath("$.name").value("Standard"));

        mockMvc.perform(patch("/api/v1/events/{id}/publish", eventId).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.ticketTiers.length()").value(1));
        mockMvc.perform(get("/api/v1/events/{id}", eventId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value(title));
        mockMvc.perform(get("/api/v1/ticket-tiers/{id}", tierId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Standard"));
        mockMvc.perform(get("/api/v1/events/organizer/me").header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].ticketTiers[0].name").value("Standard"));
        mockMvc.perform(get("/api/v1/admin/events").header("Authorization", "Bearer catalog-admin"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].ticketTiers[0].name").value("Standard"));
        mockMvc.perform(get("/api/v1/events").param("keyword", title).param("city", "rab"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
        mockMvc.perform(delete("/api/v1/venues/{id}", venueId).header("Authorization", "Bearer catalog-admin"))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsInvalidTierValuesAndInvalidEventDates() throws Exception {
        long venueId = createVenue();
        long categoryId = createCategory();
        Instant start = Instant.now().plus(5, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        String invalidEvent = """
                {"title":"Bad event","description":"Description","startDateTime":"%s","endDateTime":"%s",
                 "venueId":%d,"categoryId":%d,"capacity":20}
                """.formatted(start, start.minus(1, ChronoUnit.DAYS), venueId, categoryId);
        mockMvc.perform(post("/api/v1/events").header("Authorization", "Bearer catalog-organizer").contentType(MediaType.APPLICATION_JSON).content(invalidEvent))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void administratorUpdatesAndDeletesUnusedReferencesAndOrganizerCannotMutateThem() throws Exception {
        long category = createCategory();
        long venue = createVenue();
        String categoryBody = """
                {"name":"Updated-%s","description":"Updated description"}
                """.formatted(UUID.randomUUID());
        String venueBody = """
                {"name":"Updated venue","address":"5 Main Street","city":"Rabat","country":"Morocco","capacity":150}
                """;
        String admin = "Bearer catalog-admin";

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .put("/api/v1/categories/{id}", category).header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON).content(categoryBody))
                .andExpect(status().isOk()).andExpect(jsonPath("$.description").value("Updated description"));
        mockMvc.perform(get("/api/v1/categories/{id}", category))
                .andExpect(status().isOk()).andExpect(jsonPath("$.description").value("Updated description"));
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .put("/api/v1/venues/{id}", venue).header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON).content(venueBody))
                .andExpect(status().isOk()).andExpect(jsonPath("$.capacity").value(150));
        mockMvc.perform(get("/api/v1/venues/{id}", venue))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Updated venue"));
        mockMvc.perform(delete("/api/v1/venues/{id}", venue).header("Authorization", "Bearer catalog-organizer"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/categories").header("Authorization", "Bearer catalog-organizer")
                        .contentType(MediaType.APPLICATION_JSON).content(categoryBody))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/categories/{id}", category).header("Authorization", admin))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/venues/{id}", venue).header("Authorization", admin))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/categories/{id}", category)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/venues/{id}", venue)).andExpect(status().isNotFound());
    }

    @Test
    void administratorEventPathsRequireTheAdministratorRole() throws Exception {
        for (String path : List.of("/api/v1/admin/events", "/api/v1/admin/events/test",
                "/api/v1/test/admin/events")) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("Authorization", "Bearer catalog-organizer"))
                    .andExpect(status().isForbidden());
        }
    }

    private long createVenue() throws Exception {
        String body = """
                {"name":"Venue-%s","address":"1 Main Street","city":"Rabat","country":"Morocco",
                 "description":"Concert hall","capacity":200}
                """.formatted(UUID.randomUUID());
        String location = mockMvc.perform(post("/api/v1/venues").header("Authorization", "Bearer catalog-admin").contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getHeader("Location");
        return Long.parseLong(location.substring(location.lastIndexOf('/') + 1));
    }

    private long createCategory() throws Exception {
        String body = """
                {"name":"Category-%s","description":"Music"}
                """.formatted(UUID.randomUUID());
        String location = mockMvc.perform(post("/api/v1/categories").header("Authorization", "Bearer catalog-admin").contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getHeader("Location");
        return Long.parseLong(location.substring(location.lastIndexOf('/') + 1));
    }
}
