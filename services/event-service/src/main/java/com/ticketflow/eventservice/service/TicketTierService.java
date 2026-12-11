package com.ticketflow.eventservice.service;

import com.ticketflow.eventservice.dto.request.TicketTierRequest;
import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.TicketTier;
import com.ticketflow.eventservice.exceptions.BusinessException;
import com.ticketflow.eventservice.exceptions.ResourceNotFoundException;
import com.ticketflow.eventservice.repos.EventRepo;
import com.ticketflow.eventservice.repos.TicketTierRepo;
import com.ticketflow.eventservice.security.AuthorizationService;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class TicketTierService {

    private final EventRepo eventRepo;
    private final TicketTierRepo ticketTierRepo;
    private final AuthorizationService authorizationService;

    public TicketTierService(EventRepo eventRepo, TicketTierRepo ticketTierRepo, AuthorizationService authorizationService) {
        this.eventRepo = eventRepo;
        this.ticketTierRepo = ticketTierRepo;
        this.authorizationService = authorizationService;
    }

    @Transactional(readOnly = true)
    public List<TicketTier> listForEvent(Long eventId) {
        getEvent(eventId);
        return ticketTierRepo.findByEventIdOrderByIdAsc(eventId);
    }

    @Transactional(readOnly = true)
    public TicketTier get(Long id) {
        return ticketTierRepo.findWithEventById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket tier", id));
    }

    public TicketTier create(Long eventId, TicketTierRequest request) {
        Event event = getEvent(eventId);
        authorizationService.requireCanManageEvent(event.getOwnerId(), "You do not have permission to add ticket tiers to this event");
        ensureEditable(event);
        validate(request, event);
        long total = ticketTierRepo.findByEventIdOrderByIdAsc(eventId).stream()
                .mapToLong(TicketTier::getQuantity).sum();
        if (total + request.quantity() > event.getCapacity()) {
            throw new BusinessException("Ticket quantities cannot exceed the event capacity");
        }
        TicketTier ticketTier = new TicketTier(request.name().trim(), request.description(), request.price(),
                request.quantity(), request.salesStartDate(), request.salesEndDate(), event);
        event.addTicketTier(ticketTier);
        event.refreshUpdatedAt();
        return ticketTierRepo.save(ticketTier);
    }

    public TicketTier update(Long id, TicketTierRequest request) {
        TicketTier ticketTier = get(id);
        Event event = ticketTier.getEvent();
        authorizationService.requireCanManageEvent(event.getOwnerId(), "You do not have permission to modify this ticket tier");
        ensureEditable(event);
        validate(request, event);
        long otherQuantity = ticketTierRepo.findByEventIdOrderByIdAsc(event.getId()).stream()
                .filter(tier -> !tier.getId().equals(id))
                .mapToLong(TicketTier::getQuantity).sum();
        if (otherQuantity + request.quantity() > event.getCapacity()) {
            throw new BusinessException("Ticket quantities cannot exceed the event capacity");
        }
        ticketTier.update(request.name().trim(), request.description(), request.price(), request.quantity(),
                request.salesStartDate(), request.salesEndDate());
        event.refreshUpdatedAt();
        return ticketTier;
    }

    public void delete(Long id) {
        TicketTier ticketTier = get(id);
        authorizationService.requireCanManageEvent(ticketTier.getEvent().getOwnerId(), "You do not have permission to delete this ticket tier");
        ensureEditable(ticketTier.getEvent());
        ticketTier.getEvent().removeTicketTier(ticketTier);
        ticketTier.getEvent().refreshUpdatedAt();
    }

    private Event getEvent(Long id) {
        return eventRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Event", id));
    }

    private void ensureEditable(Event event) {
        event.requireDraft("Ticket tiers can only be modified while the event is a draft");
    }

    private void validate(TicketTierRequest request, Event event) {
        if (request.price().signum() < 0) {
            throw new IllegalArgumentException("Ticket tier price cannot be negative");
        }
        if (!request.salesStartDate().isBefore(request.salesEndDate())) {
            throw new IllegalArgumentException("salesStartDate must be before salesEndDate");
        }
        if (request.salesEndDate().isAfter(event.getStartDateTime())) {
            throw new IllegalArgumentException("Ticket sales must end no later than the event start");
        }
    }
}
