package com.ticketflow.bookingservice.service;

import com.ticketflow.bookingservice.entities.Booking;
import com.ticketflow.bookingservice.entities.BookingLine;
import com.ticketflow.bookingservice.entities.BookingStatus;
import com.ticketflow.bookingservice.exceptions.ResourceNotFoundException;
import com.ticketflow.bookingservice.exceptions.BookingRuleException;
import com.ticketflow.bookingservice.exceptions.UpstreamUnavailableException;
import com.ticketflow.bookingservice.repos.BookingRepo;
import com.ticketflow.bookingservice.repos.InventoryRepo;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingLifecycleService {

    private final BookingRepo bookingRepo;
    private final InventoryRepo inventoryRepo;
    private final Clock clock;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final ObjectProvider<BookingOutbox> outbox;

    public BookingLifecycleService(BookingRepo bookingRepo, InventoryRepo inventoryRepo, Clock clock,
                                   ObjectProvider<BookingOutbox> outbox,
                                   org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.bookingRepo = bookingRepo;
        this.inventoryRepo = inventoryRepo;
        this.clock = clock;
        this.outbox = outbox;
        this.jdbc = jdbc;
    }

    @Transactional
    public Booking confirm(Long bookingId) {
        Booking booking = findLocked(bookingId);
        Instant now = Instant.now(clock);
        booking.confirm(now);
        for (BookingLine line : booking.getLines()) {
            requireInventoryUpdate(inventoryRepo.confirm(
                    line.getEventId(), line.getTicketTierId(), line.getQuantity()));
        }
        recordEvent(bookingId, "BookingConfirmed");
        return booking;
    }

    @Transactional
    public Booking cancel(Long bookingId) {
        Booking booking = findLocked(bookingId);
        if (booking.getStatus() == BookingStatus.CONFIRMED) {
            requestConfirmedCancellation(bookingId);
            return booking;
        }
        if (booking.getStatus() == BookingStatus.CANCELLED && booking.getConfirmedAt() != null) {
            return booking;
        }
        booking.cancel(Instant.now(clock));
        releaseInventory(booking);
        recordEvent(bookingId, "BookingCancelled");
        return booking;
    }

    private void requestConfirmedCancellation(long bookingId) {
        BookingOutbox events = outbox.getIfAvailable();
        if (events == null) {
            throw new UpstreamUnavailableException("Ticket cancellation workflow", null);
        }
        var states = jdbc.queryForList(
                "SELECT status FROM booking_cancellation_requests WHERE booking_id = ?", String.class, bookingId);
        if (states.contains("REJECTED")) {
            throw new BookingRuleException("A ticket for this reservation has already been used");
        }
        if (states.isEmpty()) {
            jdbc.update("INSERT INTO booking_cancellation_requests VALUES (?, 'PENDING')", bookingId);
            events.record(bookingId, "BookingCancellationRequested");
        }
    }

    @Transactional
    public void resolveConfirmedCancellation(long bookingId, boolean accepted) {
        Booking booking = findLocked(bookingId);
        int updated = jdbc.update("""
                UPDATE booking_cancellation_requests SET status = ?
                WHERE booking_id = ? AND status = 'PENDING'
                """, accepted ? "ACCEPTED" : "REJECTED", bookingId);
        if (updated == 0 || !accepted) {
            return;
        }
        booking.cancelConfirmed(Instant.now(clock));
        for (BookingLine line : booking.getLines()) {
            requireInventoryUpdate(inventoryRepo.releaseSold(line.getEventId(), line.getTicketTierId(), line.getQuantity()));
        }
        recordEvent(bookingId, "BookingCancelled");
    }

    @Transactional
    public Booking failPayment(Long bookingId) {
        Booking booking = findLocked(bookingId);
        booking.failPayment(Instant.now(clock));
        releaseInventory(booking);
        return booking;
    }

    @Transactional
    public boolean expire(Long bookingId) {
        Booking booking = bookingRepo.findLockedWithLinesById(bookingId).orElse(null);
        if (booking == null || booking.getStatus() != BookingStatus.PENDING_PAYMENT
                || booking.getExpiresAt().isAfter(Instant.now(clock))) {
            return false;
        }
        booking.expire(Instant.now(clock));
        releaseInventory(booking);
        recordEvent(bookingId, "BookingExpired");
        return true;
    }

    private void recordEvent(Long bookingId, String type) {
        outbox.ifAvailable(events -> events.record(bookingId, type));
    }

    private Booking findLocked(Long bookingId) {
        return bookingRepo.findLockedWithLinesById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking " + bookingId + " not found"));
    }

    private void releaseInventory(Booking booking) {
        for (BookingLine line : booking.getLines()) {
            requireInventoryUpdate(inventoryRepo.release(
                    line.getEventId(), line.getTicketTierId(), line.getQuantity()));
        }
    }

    private void requireInventoryUpdate(int updatedRows) {
        if (updatedRows != 1) {
            throw new IllegalStateException("Inventory state is inconsistent with the booking");
        }
    }
}
