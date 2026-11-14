package com.ticketflow.bookingservice.service;

import com.ticketflow.bookingservice.entities.Booking;
import com.ticketflow.bookingservice.entities.BookingLine;
import com.ticketflow.bookingservice.entities.BookingStatus;
import com.ticketflow.bookingservice.exceptions.ResourceNotFoundException;
import com.ticketflow.bookingservice.repos.BookingRepo;
import com.ticketflow.bookingservice.repos.InventoryRepo;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingLifecycleService {

    private final BookingRepo bookingRepo;
    private final InventoryRepo inventoryRepo;
    private final Clock clock;

    public BookingLifecycleService(BookingRepo bookingRepo, InventoryRepo inventoryRepo, Clock clock) {
        this.bookingRepo = bookingRepo;
        this.inventoryRepo = inventoryRepo;
        this.clock = clock;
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
        return booking;
    }

    @Transactional
    public Booking cancel(Long bookingId) {
        Booking booking = findLocked(bookingId);
        booking.cancel(Instant.now(clock));
        releaseInventory(booking);
        return booking;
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
        return true;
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
