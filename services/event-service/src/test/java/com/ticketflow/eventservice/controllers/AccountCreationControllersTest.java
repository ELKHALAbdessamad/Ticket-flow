package com.ticketflow.eventservice.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import com.ticketflow.eventservice.clients.KeycloakRolesClient;
import com.ticketflow.eventservice.clients.KeycloakRolesClient.Account;
import com.ticketflow.eventservice.clients.KeycloakRolesClient.Role;
import com.ticketflow.eventservice.controllers.AdminController.CreatableRole;
import com.ticketflow.eventservice.controllers.AdminController.CreateUserRequest;
import com.ticketflow.eventservice.controllers.EntryAgentController.CreateAgentRequest;
import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.EventEntryAgent;
import com.ticketflow.eventservice.repos.EventEntryAgentRepo;
import com.ticketflow.eventservice.repos.EventRepo;
import com.ticketflow.eventservice.service.EventService;
import com.ticketflow.eventservice.service.OrganizerIdentity;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

class AccountCreationControllersTest {

    private KeycloakRolesClient keycloak;
    private CustomerServiceClient customers;
    private EventEntryAgentRepo assignments;
    private EventService eventService;
    private OrganizerIdentity organizerIdentity;
    private AdminController adminController;
    private EntryAgentController entryAgentController;

    @BeforeEach
    void setUp() {
        keycloak = mock(KeycloakRolesClient.class);
        customers = mock(CustomerServiceClient.class);
        assignments = mock(EventEntryAgentRepo.class);
        eventService = mock(EventService.class);
        organizerIdentity = mock(OrganizerIdentity.class);
        adminController = new AdminController(customers, keycloak);
        entryAgentController = new EntryAgentController(
                assignments, eventService, mock(EventRepo.class), organizerIdentity, keycloak);
    }

    private UsernamePasswordAuthenticationToken auth(String sub, String role) {
        return new UsernamePasswordAuthenticationToken(sub, "n/a", List.of(new SimpleGrantedAuthority(role)));
    }

    @Test
    void adminCanCreateOrganizerAndProvisionsCustomerProfile() {
        Role orgRole = new Role("r-org", "ORGANIZER", false);
        when(keycloak.role("ORGANIZER")).thenReturn(orgRole);
        when(keycloak.createAccount(eq("org3.demo"), eq("org3@ticketflow"), eq("Nadia"), eq("Ali"), anyString(), eq(true)))
                .thenReturn("kc-org-3");
        when(keycloak.account("kc-org-3"))
                .thenReturn(new Account("kc-org-3", "org3.demo", "org3@ticketflow", "Nadia", "Ali", true, 1000L, null));
        when(keycloak.roles("kc-org-3", true)).thenReturn(List.of(orgRole));
        when(keycloak.roles("kc-org-3", false)).thenReturn(List.of(orgRole));
        when(customers.getByEmail("org3@ticketflow")).thenThrow(new RuntimeException("not found"));

        var res = adminController.createKeycloakUser(
                new CreateUserRequest("org3.demo", "org3@ticketflow", "Nadia", "Ali", "StrongPass!1", CreatableRole.ORGANIZER, true));

        assertThat(res.getStatusCode().value()).isEqualTo(201);
        assertThat(res.getBody().username()).isEqualTo("org3.demo");
        assertThat(res.getBody().roles()).containsExactly("ORGANIZER");
        verify(keycloak).changeRole("kc-org-3", orgRole, true);
        verify(customers).create(any());
    }

    @Test
    void adminCannotDeleteSelf() {
        assertThatThrownBy(() -> adminController.deleteKeycloakUser("admin-sub", auth("admin-sub", "ROLE_ADMIN")))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode().value())
                .isEqualTo(409);
        verify(keycloak, never()).deleteAccount(anyString());
    }

    @Test
    void organizerCreatesEntryAgentHardcodedAndAssignsToOwnedEvent() {
        var principal = auth("org-sub-1", "ROLE_ORGANIZER");
        Role entryRole = new Role("r-entry", "ENTRY_AGENT", false);
        when(organizerIdentity.requireId(principal)).thenReturn(2L);
        when(eventService.getOwnedEvent(2L, 2L)).thenReturn(mock(Event.class));
        when(keycloak.role("ENTRY_AGENT")).thenReturn(entryRole);
        when(keycloak.createAccount(eq("agent.gate1"), eq("gate1@ticketflow"), eq("Samir"), eq("B."), anyString(), eq(true)))
                .thenReturn("kc-agent-1");
        when(assignments.save(any(EventEntryAgent.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = entryAgentController.createAndAssignAgent(
                2L,
                new CreateAgentRequest("agent.gate1", "gate1@ticketflow", "Samir", "B.", "StrongPass!1", true),
                principal);

        assertThat(res.getStatusCode().value()).isEqualTo(201);
        assertThat(res.getBody().agentUsername()).isEqualTo("agent.gate1");
        verify(keycloak).changeRole("kc-agent-1", entryRole, true);
        verify(assignments).save(any(EventEntryAgent.class));
    }

    @Test
    void organizerDeleteKeepsAccountWhenStillAssignedToAnotherEvent() {
        var principal = auth("org-sub-1", "ROLE_ORGANIZER");
        when(organizerIdentity.requireId(principal)).thenReturn(2L);
        when(eventService.getOwnedEvent(2L, 2L)).thenReturn(mock(Event.class));
        when(assignments.existsByEventIdAndAgentSub(2L, "kc-agent-1")).thenReturn(true);
        when(assignments.countByAgentSub("kc-agent-1")).thenReturn(1L);

        var res = entryAgentController.deleteAgentAccount(2L, "kc-agent-1", principal);

        assertThat(res.accountDeleted()).isFalse();
        verify(assignments).deleteByEventIdAndAgentSub(2L, "kc-agent-1");
        verify(keycloak, never()).deleteAccount(anyString());
    }

    @Test
    void organizerDeleteRemovesAccountOnlyForPureUnassignedEntryAgent() {
        var principal = auth("org-sub-1", "ROLE_ORGANIZER");
        when(organizerIdentity.requireId(principal)).thenReturn(2L);
        when(eventService.getOwnedEvent(2L, 2L)).thenReturn(mock(Event.class));
        when(assignments.existsByEventIdAndAgentSub(2L, "kc-agent-2")).thenReturn(true);
        when(assignments.countByAgentSub("kc-agent-2")).thenReturn(0L);
        when(keycloak.account("kc-agent-2"))
                .thenReturn(new Account("kc-agent-2", "agent.gate2", "gate2@ticketflow", "A", "B", true, 1000L, null));
        when(keycloak.roles("kc-agent-2", true))
                .thenReturn(List.of(new Role("r-entry", "ENTRY_AGENT", false), new Role("r-cust", "CUSTOMER", false)));

        var res = entryAgentController.deleteAgentAccount(2L, "kc-agent-2", principal);

        assertThat(res.accountDeleted()).isTrue();
        verify(keycloak).deleteAccount("kc-agent-2");
    }

    @Test
    void organizerDeleteRefusesDeletingAccountWithOrganizerOrAdminRole() {
        var principal = auth("org-sub-1", "ROLE_ORGANIZER");
        when(organizerIdentity.requireId(principal)).thenReturn(2L);
        when(eventService.getOwnedEvent(2L, 2L)).thenReturn(mock(Event.class));
        when(assignments.existsByEventIdAndAgentSub(2L, "kc-org-2")).thenReturn(true);
        when(assignments.countByAgentSub("kc-org-2")).thenReturn(0L);
        when(keycloak.account("kc-org-2"))
                .thenReturn(new Account("kc-org-2", "org2.demo", "org2@ticketflow", "O", "2", true, 1000L, null));
        when(keycloak.roles("kc-org-2", true))
                .thenReturn(List.of(new Role("r-entry", "ENTRY_AGENT", false), new Role("r-org", "ORGANIZER", false)));

        var res = entryAgentController.deleteAgentAccount(2L, "kc-org-2", principal);

        assertThat(res.accountDeleted()).isFalse();
        verify(keycloak, never()).deleteAccount(anyString());
        verify(keycloak, never()).changeRole(anyString(), any(), anyBoolean());
    }
}
