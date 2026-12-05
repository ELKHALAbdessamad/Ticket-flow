package com.ticketflow.ticketservice.service;

import com.ticketflow.ticketservice.dto.TicketRequest;
import com.ticketflow.ticketservice.dto.TicketResponse;
import com.ticketflow.ticketservice.entity.Ticket;
import com.ticketflow.ticketservice.entity.TicketStatus;
import com.ticketflow.ticketservice.exception.TicketException;
import com.ticketflow.ticketservice.repository.TicketRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class TicketService {

    private static final Logger log = LoggerFactory.getLogger(TicketService.class);

    private final TicketRepository ticketRepository;
    private final QRCodeService qrCodeService;

    public TicketService(TicketRepository ticketRepository, QRCodeService qrCodeService) {
        this.ticketRepository = ticketRepository;
        this.qrCodeService = qrCodeService;
    }

    @Transactional
    public List<TicketResponse> generateTickets(TicketRequest request) {
        // For now, generate single ticket (later we'll support multiple tickets per booking)
        return List.of(generateTicket(request));
    }

    @Transactional
    public TicketResponse generateTicket(TicketRequest request) {
        log.info("Generating ticket for booking {} with idempotency key {}", 
                request.bookingId(), request.idempotencyKey());

        // Check idempotency
        var existingTicket = ticketRepository.findByIdempotencyKey(request.idempotencyKey());
        if (existingTicket.isPresent()) {
            log.info("Ticket already exists for idempotency key {}", request.idempotencyKey());
            return TicketResponse.from(existingTicket.get());
        }

        // Create ticket
        var ticket = new Ticket(
                request.bookingId(),
                request.customerId(),
                request.eventId(),
                request.eventTitle(),
                request.customerName(),
                request.customerEmail(),
                request.ticketTierName(),
                request.idempotencyKey()
        );

        // Generate QR code
        String qrData = generateQRCodeData(ticket);
        String qrCodeBase64 = qrCodeService.generateQRCode(qrData);
        ticket.setQrCodeData(qrCodeBase64);

        ticket = ticketRepository.save(ticket);
        log.info("Ticket generated with code {}", ticket.getTicketCode());

        return TicketResponse.from(ticket);
    }

    @Transactional
    public TicketResponse validateTicket(String ticketCode) {
        log.info("Validating ticket {}", ticketCode);

        var ticket = ticketRepository.findByTicketCode(ticketCode)
                .orElseThrow(() -> new TicketException("Ticket not found: " + ticketCode));

        ticket.validate(Instant.now());
        ticket = ticketRepository.save(ticket);

        log.info("Ticket {} validated successfully", ticketCode);
        return TicketResponse.from(ticket);
    }

    @Transactional
    public boolean invalidateUnusedTickets(Long bookingId) {
        List<Ticket> bookingTickets = ticketRepository.findLockedByBookingId(bookingId);
        if (bookingTickets.stream().anyMatch(ticket -> ticket.getStatus() == TicketStatus.VALIDATED)) {
            return false;
        }
        Instant now = Instant.now();
        bookingTickets.stream().filter(ticket -> ticket.getStatus() == TicketStatus.ISSUED)
                .forEach(ticket -> ticket.cancel(now));
        return true;
    }

    @Transactional
    public void cancelTicketsForBooking(Long bookingId) {
        log.info("Cancelling tickets for booking {}", bookingId);

        List<Ticket> tickets = ticketRepository.findByBookingId(bookingId);
        Instant now = Instant.now();

        for (Ticket ticket : tickets) {
            try {
                ticket.cancel(now);
                log.info("Cancelled ticket {}", ticket.getTicketCode());
            } catch (IllegalStateException e) {
                log.warn("Could not cancel ticket {}: {}", ticket.getTicketCode(), e.getMessage());
            }
        }

        ticketRepository.saveAll(tickets);
        log.info("Cancelled {} tickets for booking {}", tickets.size(), bookingId);
    }

    @Transactional(readOnly = true)
    public TicketResponse getTicket(String ticketCode) {
        var ticket = ticketRepository.findByTicketCode(ticketCode)
                .orElseThrow(() -> new TicketException("Ticket not found: " + ticketCode));
        return TicketResponse.from(ticket);
    }

    @Transactional(readOnly = true)
    public TicketResponse getTicketByCode(String ticketCode) {
        return getTicket(ticketCode);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getTicketsByBookingId(Long bookingId) {
        return ticketRepository.findByBookingId(bookingId).stream()
                .map(TicketResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getTicketsByBooking(Long bookingId) {
        return getTicketsByBookingId(bookingId);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getTicketsByCustomerId(Long customerId) {
        return ticketRepository.findByCustomerId(customerId).stream()
                .map(TicketResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getTicketsByCustomer(Long customerId) {
        return getTicketsByCustomerId(customerId);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getActiveTicketsByCustomer(Long customerId) {
        return ticketRepository.findByCustomerIdAndStatus(customerId, TicketStatus.ISSUED).stream()
                .map(TicketResponse::from)
                .toList();
    }

    private String generateQRCodeData(Ticket ticket) {
        return String.format("TICKET:%s|EVENT:%d|CUSTOMER:%d|BOOKING:%d",
                ticket.getTicketCode(),
                ticket.getEventId(),
                ticket.getCustomerId(),
                ticket.getBookingId());
    }
}
