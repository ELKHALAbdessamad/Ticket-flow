package com.ticketflow.ticketservice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ticketflow.ticketservice.entity.EntryValidation;
import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketGroup;
import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.exception.TicketStateConflict;
import com.ticketflow.ticketservice.repository.EntryValidationRepository;
import com.ticketflow.ticketservice.repository.TicketGroupRepository;
import com.ticketflow.ticketservice.repository.TicketRepository;
import com.ticketflow.ticketservice.service.EntryControlService.EntryMode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

class EntryControlServiceTest {

    private TicketRepository ticketRepository;
    private TicketGroupRepository groupRepository;
    private EntryValidationRepository auditRepository;
    private QRCodeService qrCodeService;
    private EntryControlService service;
    private AtomicBoolean allowAccess;
    private Jwt organizerJwt;
    private Jwt agentJwt;
    private Jwt customerJwt;

    @BeforeEach
    void setUp() {
        ticketRepository = mock(TicketRepository.class);
        groupRepository = mock(TicketGroupRepository.class);
        auditRepository = mock(EntryValidationRepository.class);
        qrCodeService = mock(QRCodeService.class);
        allowAccess = new AtomicBoolean(true);

        service = new EntryControlService(
                ticketRepository, groupRepository, auditRepository, qrCodeService,
                RestClient.builder(), "http://localhost:8082") {
            @Override
            public void verifyEntryAccess(Long eventId, Jwt principal) {
                if (!allowAccess.get()) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                }
            }
        };

        when(auditRepository.save(any(EntryValidation.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ticketRepository.save(any(Ticket.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ticketRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        organizerJwt = jwt("sub-org-1", "organizer1.demo", List.of("ORGANIZER"));
        agentJwt = jwt("sub-agent-1", "agent1.demo", List.of("ENTRY_AGENT"));
        customerJwt = jwt("sub-cust-1", "customer.demo", List.of("CUSTOMER"));
    }

    private Jwt jwt(String sub, String username, List<String> roles) {
        return Jwt.withTokenValue("tok-" + sub)
                .header("alg", "none")
                .subject(sub)
                .claim("preferred_username", username)
                .claim("realm_access", Map.of("roles", roles))
                .build();
    }

    private List<Ticket> groupOfFive(Long bookingId, Long eventId) {
        return List.of(
                new Ticket(bookingId, 10L, eventId, "Jazz", "Alice", "alice@test.fr", "Normal", "k1"),
                new Ticket(bookingId, 10L, eventId, "Jazz", "Alice", "alice@test.fr", "Normal", "k2"),
                new Ticket(bookingId, 10L, eventId, "Jazz", "Alice", "alice@test.fr", "Normal", "k3"),
                new Ticket(bookingId, 10L, eventId, "Jazz", "Alice", "alice@test.fr", "VIP", "k4"),
                new Ticket(bookingId, 10L, eventId, "Jazz", "Alice", "alice@test.fr", "VIP", "k5"));
    }

    @Test
    void lookupDoesNotConsumeEntry() {
        Ticket ticket = new Ticket(1L, 10L, 42L, "Jazz", "Alice", "alice@test.fr", "VIP", "k1");
        when(ticketRepository.findByTicketCode(ticket.getTicketCode())).thenReturn(Optional.of(ticket));

        var res = service.lookup("TICKET:" + ticket.getTicketCode() + "|EVENT:42|CUSTOMER:10|BOOKING:1", agentJwt);

        assertThat(res.type()).isEqualTo("INDIVIDUAL");
        assertThat(res.remainingPlaces()).isEqualTo(1);
        assertThat(res.canValidateOne()).isTrue();
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.ISSUED);
        verify(auditRepository, never()).save(any());
    }

    @Test
    void individualTicketValidatedOnceThenRejected() {
        Ticket ticket = new Ticket(1L, 10L, 42L, "Jazz", "Alice", "alice@test.fr", "VIP", "k1");
        when(ticketRepository.findLockedByTicketCode(ticket.getTicketCode())).thenReturn(Optional.of(ticket));
        when(auditRepository.findByIdempotencyKey("key-1")).thenReturn(Optional.empty());
        when(auditRepository.findByIdempotencyKey("key-2")).thenReturn(Optional.empty());

        var first = service.validate(ticket.getTicketCode(), EntryMode.INDIVIDUAL, "key-1", organizerJwt);
        assertThat(first.consumedCount()).isEqualTo(1);
        assertThat(first.remainingAfter()).isZero();
        assertThat(first.replayed()).isFalse();

        assertThatThrownBy(() -> service.validate(ticket.getTicketCode(), EntryMode.INDIVIDUAL, "key-2", organizerJwt))
                .isInstanceOf(TicketStateConflict.class);
    }

    @Test
    void cancelledTicketIsRejected() {
        Ticket ticket = new Ticket(1L, 10L, 42L, "Jazz", "Alice", "alice@test.fr", "VIP", "k1");
        ticket.cancel(Instant.now());
        when(ticketRepository.findLockedByTicketCode(ticket.getTicketCode())).thenReturn(Optional.of(ticket));
        when(auditRepository.findByIdempotencyKey("key-cancel")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.validate(ticket.getTicketCode(), EntryMode.INDIVIDUAL, "key-cancel", agentJwt))
                .isInstanceOf(TicketStateConflict.class);
    }

    @Test
    void groupAllowsPartial1Plus1Plus3ThenRefusesExtra() {
        TicketGroup group = new TicketGroup(5L, 42L, 10L);
        List<Ticket> tickets = groupOfFive(5L, 42L);
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(5L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        var r1 = service.validate("GROUP:" + group.getGroupCode(), EntryMode.GROUP_ONE, "g-1", agentJwt);
        assertThat(r1.consumedCount()).isEqualTo(1);
        assertThat(r1.remainingAfter()).isEqualTo(4);

        var r2 = service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "g-2", agentJwt);
        assertThat(r2.consumedCount()).isEqualTo(1);
        assertThat(r2.remainingAfter()).isEqualTo(3);

        var r3 = service.validate(group.getGroupCode(), EntryMode.GROUP_ALL, "g-3", organizerJwt);
        assertThat(r3.consumedCount()).isEqualTo(3);
        assertThat(r3.remainingAfter()).isZero();

        assertThatThrownBy(() -> service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "g-4", agentJwt))
                .isInstanceOf(TicketStateConflict.class);
    }

    @Test
    void groupAllValidatesFiveInOneShot() {
        TicketGroup group = new TicketGroup(6L, 42L, 10L);
        List<Ticket> tickets = groupOfFive(6L, 42L);
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(6L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey("all-1")).thenReturn(Optional.empty());

        var result = service.validate(group.getGroupCode(), EntryMode.GROUP_ALL, "all-1", agentJwt);
        assertThat(result.consumedCount()).isEqualTo(5);
        assertThat(result.remainingAfter()).isZero();
        assertThat(tickets).allMatch(t -> t.getStatus() == TicketStatus.VALIDATED);
    }

    @Test
    void mixingIndividualAndGroupSharesSameFivePlaces() {
        TicketGroup group = new TicketGroup(7L, 42L, 10L);
        List<Ticket> tickets = groupOfFive(7L, 42L);
        Ticket first = tickets.get(0);
        when(ticketRepository.findLockedByTicketCode(first.getTicketCode())).thenReturn(Optional.of(first));
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(7L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        service.validate(first.getTicketCode(), EntryMode.INDIVIDUAL, "mix-1", agentJwt);
        var rest = service.validate(group.getGroupCode(), EntryMode.GROUP_ALL, "mix-2", agentJwt);

        assertThat(rest.consumedCount()).isEqualTo(4);
        assertThat(rest.remainingAfter()).isZero();
    }

    @Test
    void idempotentReplayReturnsPriorResultWithoutDoubleConsumption() {
        EntryValidation prior = new EntryValidation(
                "replay-1", 42L, 7L, 99L, "sub-agent-1", "agent1.demo",
                "GROUP_ALL", 5, 0, "Jazz", "5× Normal", Instant.now());
        when(auditRepository.findByIdempotencyKey("replay-1")).thenReturn(Optional.of(prior));

        var replayed = service.validate("GRP-00000000000000000000000000000000", EntryMode.GROUP_ALL, "replay-1", agentJwt);

        assertThat(replayed.replayed()).isTrue();
        assertThat(replayed.consumedCount()).isEqualTo(5);
        verify(ticketRepository, never()).saveAll(anyList());
    }

    @Test
    void unassignedAgentOrCustomerIsRejected() {
        Ticket ticket = new Ticket(1L, 10L, 99L, "Other", "Bob", "bob@test.fr", "Normal", "k9");
        when(ticketRepository.findByTicketCode(ticket.getTicketCode())).thenReturn(Optional.of(ticket));

        allowAccess.set(false);
        assertThatThrownBy(() -> service.lookup(ticket.getTicketCode(), agentJwt))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode().value())
                .isEqualTo(403);

        allowAccess.set(true);
        assertThatThrownBy(() -> service.lookup(ticket.getTicketCode(), customerJwt))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode().value())
                .isEqualTo(403);
    }

    @Test
    void wrongEventIsRejectedByEntryAccessCheck() {
        AtomicBoolean checkedWrongEvent = new AtomicBoolean(false);
        EntryControlService eventCheckedService = new EntryControlService(
                ticketRepository, groupRepository, auditRepository, qrCodeService,
                RestClient.builder(), "http://localhost:8082") {
            @Override
            public void verifyEntryAccess(Long eventId, Jwt principal) {
                if (Long.valueOf(999L).equals(eventId)) {
                    checkedWrongEvent.set(true);
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                }
            }
        };
        Ticket wrongEventTicket = new Ticket(2L, 10L, 999L, "Other Event", "Bob", "bob@test.fr", "Normal", "k-wrong");
        when(ticketRepository.findByTicketCode(wrongEventTicket.getTicketCode()))
                .thenReturn(Optional.of(wrongEventTicket));
        when(ticketRepository.findLockedByTicketCode(wrongEventTicket.getTicketCode()))
                .thenReturn(Optional.of(wrongEventTicket));
        when(auditRepository.findByIdempotencyKey("wrong-ev")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> eventCheckedService.lookup(wrongEventTicket.getTicketCode(), agentJwt))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode().value())
                .isEqualTo(403);
        assertThatThrownBy(() -> eventCheckedService.validate(
                wrongEventTicket.getTicketCode(), EntryMode.INDIVIDUAL, "wrong-ev", agentJwt))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode().value())
                .isEqualTo(403);
        assertThat(checkedWrongEvent).isTrue();
        assertThat(wrongEventTicket.getStatus()).isEqualTo(TicketStatus.ISSUED);
    }

    @Test
    void concurrentGroupScansNeverExceedTotalPlaces() throws Exception {
        TicketGroup group = new TicketGroup(8L, 42L, 10L);
        List<Ticket> tickets = groupOfFive(8L, 42L);
        Object dbRowLock = new Object();
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenAnswer(inv -> {
            synchronized (dbRowLock) {
                return Optional.of(group);
            }
        });
        when(ticketRepository.findLockedByBookingIdAndEventId(8L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(8);
        java.util.concurrent.CountDownLatch ready = new java.util.concurrent.CountDownLatch(8);
        java.util.concurrent.CountDownLatch start = new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.atomic.AtomicInteger admitted = new java.util.concurrent.atomic.AtomicInteger();
        java.util.concurrent.atomic.AtomicInteger rejected = new java.util.concurrent.atomic.AtomicInteger();
        try {
            List<java.util.concurrent.Future<?>> futures = new java.util.ArrayList<>();
            for (int i = 0; i < 8; i++) {
                String key = "conc-" + i;
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    try {
                        start.await();
                        synchronized (dbRowLock) {
                            var res = service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, key, agentJwt);
                            admitted.addAndGet(res.consumedCount());
                        }
                    } catch (TicketStateConflict e) {
                        rejected.incrementAndGet();
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                }));
            }
            ready.await();
            start.countDown();
            for (var f : futures) {
                f.get();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(admitted.get()).isEqualTo(5);
        assertThat(rejected.get()).isEqualTo(3);
        assertThat(tickets).allMatch(t -> t.getStatus() == TicketStatus.VALIDATED);
    }

    private List<Ticket> groupOfThree(Long bookingId, Long eventId) {
        return List.of(
                new Ticket(bookingId, 10L, eventId, "Concert", "Sara", "sara@test.fr", "Normal", "t3-1"),
                new Ticket(bookingId, 10L, eventId, "Concert", "Sara", "sara@test.fr", "Normal", "t3-2"),
                new Ticket(bookingId, 10L, eventId, "Concert", "Sara", "sara@test.fr", "Normal", "t3-3"));
    }

    @Test
    void passOfThreeAllowsThreeSeparateArrivalsThenRejectsFourth() {
        TicketGroup group = new TicketGroup(30L, 42L, 10L);
        List<Ticket> tickets = groupOfThree(30L, 42L);
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(30L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        assertThat(service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-a", agentJwt).remainingAfter()).isEqualTo(2);
        assertThat(service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-b", agentJwt).remainingAfter()).isEqualTo(1);
        assertThat(service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-c", agentJwt).remainingAfter()).isZero();
        assertThatThrownBy(() -> service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-d", agentJwt))
                .isInstanceOf(TicketStateConflict.class);
    }

    @Test
    void passOfThreeAllInOneClickThenRejectsReplayWithNewKey() {
        TicketGroup group = new TicketGroup(31L, 42L, 10L);
        List<Ticket> tickets = groupOfThree(31L, 42L);
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(31L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        var res = service.validate(group.getGroupCode(), EntryMode.GROUP_ALL, "p3-all", agentJwt);
        assertThat(res.consumedCount()).isEqualTo(3);
        assertThat(res.remainingAfter()).isZero();
        assertThatThrownBy(() -> service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-extra", agentJwt))
                .isInstanceOf(TicketStateConflict.class);
    }

    @Test
    void passOfThreeOneArrivalThenTwoRemainingThenRejectsExtra() {
        TicketGroup group = new TicketGroup(32L, 42L, 10L);
        List<Ticket> tickets = groupOfThree(32L, 42L);
        when(groupRepository.findLockedByGroupCode(group.getGroupCode())).thenReturn(Optional.of(group));
        when(ticketRepository.findLockedByBookingIdAndEventId(32L, 42L)).thenReturn(tickets);
        when(auditRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());

        var first = service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-1", agentJwt);
        assertThat(first.consumedCount()).isEqualTo(1);
        assertThat(first.remainingAfter()).isEqualTo(2);

        var rest = service.validate(group.getGroupCode(), EntryMode.GROUP_ALL, "p3-rest", agentJwt);
        assertThat(rest.consumedCount()).isEqualTo(2);
        assertThat(rest.remainingAfter()).isZero();

        assertThatThrownBy(() -> service.validate(group.getGroupCode(), EntryMode.GROUP_ONE, "p3-over", agentJwt))
                .isInstanceOf(TicketStateConflict.class);
    }
}
