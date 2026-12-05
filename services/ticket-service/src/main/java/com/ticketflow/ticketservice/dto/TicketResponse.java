package com.ticketflow.ticketservice.dto;

import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketStatus;

import java.time.Instant;

public record TicketResponse(
    Long id,
    String ticketCode,
    Long bookingId,
    Long customerId,
    Long eventId,
    String eventTitle,
    String customerName,
    String customerEmail,
    String ticketTierName,
    TicketStatus status,
    String qrCodeData,
    Instant issuedAt,
    Instant validatedAt
) {
    public static TicketResponse from(Ticket ticket) {
        return new TicketResponse(
            ticket.getId(),
            ticket.getTicketCode(),
            ticket.getBookingId(),
            ticket.getCustomerId(),
            ticket.getEventId(),
            ticket.getEventTitle(),
            ticket.getCustomerName(),
            ticket.getCustomerEmail(),
            ticket.getTicketTierName(),
            ticket.getStatus(),
            ticket.getQrCodeData(),
            ticket.getIssuedAt(),
            ticket.getValidatedAt()
        );
    }
}
