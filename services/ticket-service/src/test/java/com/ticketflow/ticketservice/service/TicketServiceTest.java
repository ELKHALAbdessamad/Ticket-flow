package com.ticketflow.ticketservice.service;

import com.ticketflow.ticketservice.dto.TicketRequest;
import com.ticketflow.ticketservice.dto.TicketResponse;
import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.exception.TicketException;
import com.ticketflow.ticketservice.repository.TicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TicketServiceTest {

    @Mock
    private TicketRepository ticketRepository;

    @Mock
    private QRCodeService qrCodeService;

    @InjectMocks
    private TicketService ticketService;

    private TicketRequest testRequest;
    private Ticket testTicket;

    @BeforeEach
    void setUp() {
        testRequest = new TicketRequest(
                1L,
                100L,
                200L,
                "Jazz Festival 2024",
                "John Doe",
                "john@example.com",
                "VIP",
                "idempotency-key-123"
        );

        testTicket = new Ticket(
                1L,
                100L,
                200L,
                "Jazz Festival 2024",
                "John Doe",
                "john@example.com",
                "VIP",
                "idempotency-key-123"
        );
    }

    @Test
    @DisplayName("Should generate ticket successfully")
    void shouldGenerateTicketSuccessfully() {
        // Given
        when(ticketRepository.findByIdempotencyKey(testRequest.idempotencyKey())).thenReturn(Optional.empty());
        when(qrCodeService.generateQRCode(any())).thenReturn("BASE64_QR_CODE_DATA");
        when(ticketRepository.save(any(Ticket.class))).thenReturn(testTicket);

        // When
        List<TicketResponse> responses = ticketService.generateTickets(testRequest);

        // Then
        assertThat(responses).hasSize(1);
        TicketResponse response = responses.get(0);
        assertThat(response.bookingId()).isEqualTo(1L);
        assertThat(response.customerId()).isEqualTo(100L);
        assertThat(response.eventId()).isEqualTo(200L);
        assertThat(response.status()).isEqualTo(TicketStatus.ISSUED);

        verify(ticketRepository).findByIdempotencyKey(testRequest.idempotencyKey());
        verify(qrCodeService).generateQRCode(any());
        verify(ticketRepository).save(any(Ticket.class));
    }

    @Test
    @DisplayName("Should return existing ticket when idempotency key already exists")
    void shouldReturnExistingTicketForIdempotencyKey() {
        // Given
        testTicket.setQrCodeData("EXISTING_QR_CODE");
        when(ticketRepository.findByIdempotencyKey(testRequest.idempotencyKey()))
                .thenReturn(Optional.of(testTicket));

        // When
        List<TicketResponse> responses = ticketService.generateTickets(testRequest);

        // Then
        assertThat(responses).hasSize(1);
        TicketResponse response = responses.get(0);
        assertThat(response.bookingId()).isEqualTo(1L);

        verify(ticketRepository).findByIdempotencyKey(testRequest.idempotencyKey());
        verify(qrCodeService, never()).generateQRCode(any());
        verify(ticketRepository, never()).save(any(Ticket.class));
    }

    @Test
    @DisplayName("Should validate ticket successfully")
    void shouldValidateTicketSuccessfully() {
        // Given
        String ticketCode = testTicket.getTicketCode();
        when(ticketRepository.findLockedByTicketCode(ticketCode)).thenReturn(Optional.of(testTicket));
        when(ticketRepository.save(any(Ticket.class))).thenReturn(testTicket);

        // When
        TicketResponse response = ticketService.validateTicket(ticketCode);

        // Then
        assertThat(response).isNotNull();
        assertThat(response.status()).isEqualTo(TicketStatus.VALIDATED);
        verify(ticketRepository).findLockedByTicketCode(ticketCode);
        verify(ticketRepository).save(any(Ticket.class));
    }

    @Test
    @DisplayName("Should throw exception when validating non-existent ticket")
    void shouldThrowExceptionWhenValidatingNonExistentTicket() {
        // Given
        String ticketCode = "NON-EXISTENT";
        when(ticketRepository.findLockedByTicketCode(ticketCode)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> ticketService.validateTicket(ticketCode))
                .isInstanceOf(TicketException.class)
                .hasMessageContaining("Ticket not found");

        verify(ticketRepository).findLockedByTicketCode(ticketCode);
        verify(ticketRepository, never()).save(any(Ticket.class));
    }

    @Test
    @DisplayName("Should cancel tickets for booking")
    void shouldCancelTicketsForBooking() {
        // Given
        Long bookingId = 1L;
        Ticket ticket1 = new Ticket(bookingId, 100L, 200L, "Event", "John", "john@test.com", "VIP", "key1");
        Ticket ticket2 = new Ticket(bookingId, 100L, 200L, "Event", "John", "john@test.com", "Regular", "key2");
        
        when(ticketRepository.findByBookingId(bookingId)).thenReturn(List.of(ticket1, ticket2));
        when(ticketRepository.saveAll(any())).thenReturn(List.of(ticket1, ticket2));

        // When
        ticketService.cancelTicketsForBooking(bookingId);

        // Then
        verify(ticketRepository).findByBookingId(bookingId);
        verify(ticketRepository).saveAll(any());
    }

    @Test
    @DisplayName("Should get ticket by code")
    void shouldGetTicketByCode() {
        // Given
        String ticketCode = testTicket.getTicketCode();
        when(ticketRepository.findByTicketCode(ticketCode)).thenReturn(Optional.of(testTicket));

        // When
        TicketResponse response = ticketService.getTicket(ticketCode);

        // Then
        assertThat(response).isNotNull();
        assertThat(response.ticketCode()).isEqualTo(ticketCode);
        verify(ticketRepository).findByTicketCode(ticketCode);
    }

    @Test
    @DisplayName("Should throw exception when getting non-existent ticket")
    void shouldThrowExceptionWhenGettingNonExistentTicket() {
        // Given
        String ticketCode = "NON-EXISTENT";
        when(ticketRepository.findByTicketCode(ticketCode)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> ticketService.getTicket(ticketCode))
                .isInstanceOf(TicketException.class)
                .hasMessageContaining("Ticket not found");
    }

    @Test
    @DisplayName("Should get tickets by booking ID")
    void shouldGetTicketsByBookingId() {
        // Given
        Long bookingId = 1L;
        when(ticketRepository.findByBookingId(bookingId)).thenReturn(List.of(testTicket));

        // When
        List<TicketResponse> responses = ticketService.getTicketsByBookingId(bookingId);

        // Then
        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).bookingId()).isEqualTo(bookingId);
        verify(ticketRepository).findByBookingId(bookingId);
    }

    @Test
    @DisplayName("Should get tickets by customer ID")
    void shouldGetTicketsByCustomerId() {
        // Given
        Long customerId = 100L;
        when(ticketRepository.findByCustomerId(customerId)).thenReturn(List.of(testTicket));

        // When
        List<TicketResponse> responses = ticketService.getTicketsByCustomerId(customerId);

        // Then
        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).customerId()).isEqualTo(customerId);
        verify(ticketRepository).findByCustomerId(customerId);
    }

    @Test
    void rejectsCancellationWhenAnyTicketWasUsed() {
        testTicket.validate(Instant.now());
        var unused = new Ticket(1L, 100L, 200L, "Jazz", "John Doe",
                "john@example.com", "VIP", "another-place");
        when(ticketRepository.findLockedByBookingId(1L)).thenReturn(List.of(testTicket, unused));

        assertThat(ticketService.invalidateUnusedTickets(1L)).isFalse();
        assertThat(testTicket.getStatus()).isEqualTo(TicketStatus.VALIDATED);
        assertThat(unused.getStatus()).isEqualTo(TicketStatus.ISSUED);
    }

    @Test
    void invalidatesAllUnusedTicketsAndAcceptsReplay() {
        when(ticketRepository.findLockedByBookingId(1L)).thenReturn(List.of(testTicket));

        assertThat(ticketService.invalidateUnusedTickets(1L)).isTrue();
        assertThat(ticketService.invalidateUnusedTickets(1L)).isTrue();
        assertThat(testTicket.getStatus()).isEqualTo(TicketStatus.CANCELLED);
    }
}
