package com.ticketflow.bookingservice.service;

import com.ticketflow.bookingservice.clients.dto.EventServiceEventResponse;
import com.ticketflow.bookingservice.clients.dto.EventServiceTicketTierResponse;
import com.ticketflow.bookingservice.dto.request.BookingLineRequest;
import com.ticketflow.bookingservice.dto.request.CreateBookingRequest;
import com.ticketflow.bookingservice.entities.Booking;
import com.ticketflow.bookingservice.entities.IdempotencyRecord;
import com.ticketflow.bookingservice.entities.Inventory;
import com.ticketflow.bookingservice.exceptions.InsufficientInventoryException;
import com.ticketflow.bookingservice.repos.BookingRepo;
import com.ticketflow.bookingservice.repos.IdempotencyRecordRepo;
import com.ticketflow.bookingservice.repos.InventoryRepo;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingCreationTransaction {

    private final BookingRepo bookingRepo;
    private final IdempotencyRecordRepo idempotencyRepo;
    private final InventoryRepo inventoryRepo;
    private final Clock clock;
    private final Duration holdDuration;
    private final String currency;

    public BookingCreationTransaction(
            BookingRepo bookingRepo,
            IdempotencyRecordRepo idempotencyRepo,
            InventoryRepo inventoryRepo,
            Clock clock,
            @Value("${ticketflow.booking.hold-duration:PT10M}") Duration holdDuration,
            @Value("${ticketflow.booking.currency:USD}") String currency) {
        this.bookingRepo = bookingRepo;
        this.idempotencyRepo = idempotencyRepo;
        this.inventoryRepo = inventoryRepo;
        this.clock = clock;
        this.holdDuration = holdDuration;
        this.currency = currency;
    }

    @Transactional
    public synchronized Booking create(CreateBookingRequest request, String requestHash,
                                       EventServiceEventResponse event,
                                       Map<Long, EventServiceTicketTierResponse> tiers) {
        for (BookingLineRequest line : request.lines()) {
            EventServiceTicketTierResponse tier = tiers.get(line.ticketTierId());
            Inventory inventory = inventoryRepo.findLockedByEventIdAndTicketTierId(
                    request.eventId(), line.ticketTierId()).orElseGet(() ->
                    inventoryRepo.saveAndFlush(new Inventory(request.eventId(), line.ticketTierId(),
                            tier.quantity())));
            if (inventory.getTotalQuantity() != tier.quantity()) {
                throw new InsufficientInventoryException("Ticket tier inventory changed; please retry");
            }
            if (inventoryRepo.reserve(request.eventId(), line.ticketTierId(), line.quantity()) != 1) {
                throw new InsufficientInventoryException("Not enough tickets are available");
            }
        }

        Instant now = Instant.now(clock);
        Booking booking = new Booking(request.customerId(), currency, now, now.plus(holdDuration));
        for (BookingLineRequest line : request.lines()) {
            EventServiceTicketTierResponse tier = tiers.get(line.ticketTierId());
            booking.addLine(event.id(), tier.id(), event.title(), tier.name(), tier.price(), line.quantity());
        }
        Booking saved = bookingRepo.saveAndFlush(booking);
        idempotencyRepo.save(new IdempotencyRecord(request.customerId(), request.idempotencyKey(),
                requestHash, saved.getId()));
        return saved;
    }
}
