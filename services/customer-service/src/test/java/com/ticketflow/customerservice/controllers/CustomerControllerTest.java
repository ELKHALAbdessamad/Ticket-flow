package com.ticketflow.customerservice.controllers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
class CustomerControllerTest {

    @Autowired
    MockMvc mockMvc;

    private static String body(String email) {
        return """
                {"firstName":"John","lastName":"Doe","email":"%s","phone":"+212600000000"}
                """.formatted(email);
    }

    private static String uniqueEmail() {
        return UUID.randomUUID() + "@example.com";
    }

    @Test
    void createThenGetThenDelete() throws Exception {
        String location = mockMvc.perform(post("/api/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(uniqueEmail())))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andReturn().getResponse().getHeader("Location");

        mockMvc.perform(get(URI.create(location)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"));

        mockMvc.perform(delete(URI.create(location)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get(URI.create(location)))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidEmail() throws Exception {
        mockMvc.perform(post("/api/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("not-an-email")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsDuplicateEmail() throws Exception {
        String email = uniqueEmail();
        mockMvc.perform(post("/api/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(email)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(email)))
                .andExpect(status().isConflict());
    }

    @Test
    void findsCustomerByEmail() throws Exception {
        String email = uniqueEmail();
        mockMvc.perform(post("/api/v1/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(email)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/customers/by-email").param("email", email))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        mockMvc.perform(get("/api/v1/customers/by-email").param("email", "missing@example.com"))
                .andExpect(status().isNotFound());
    }

    @Test
    void persistsPreferencesAndHandlesAccountLifecycle() throws Exception {
        String location = mockMvc.perform(post("/api/v1/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(uniqueEmail())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getHeader("Location");

        mockMvc.perform(get(URI.create(location + "/preferences")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailNotifications").value(true));
        mockMvc.perform(put(URI.create(location + "/preferences"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"emailNotifications":false,"smsNotifications":true,"preferredLanguage":"ar-MA",
                                 "favoriteCategoryIds":[12],"favoriteCities":["Casablanca"]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(get(URI.create(location + "/preferences")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.smsNotifications").value(true))
                .andExpect(jsonPath("$.preferredLanguage").value("ar-MA"))
                .andExpect(jsonPath("$.favoriteCategoryIds[0]").value(12))
                .andExpect(jsonPath("$.favoriteCities[0]").value("Casablanca"));

        mockMvc.perform(put(URI.create(location + "/preferences"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch(URI.create(location + "/deactivate")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        mockMvc.perform(patch(URI.create(location + "/activate")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
        mockMvc.perform(delete(URI.create(location))).andExpect(status().isNoContent());
        mockMvc.perform(patch(URI.create(location + "/activate"))).andExpect(status().isNotFound());
    }
}
