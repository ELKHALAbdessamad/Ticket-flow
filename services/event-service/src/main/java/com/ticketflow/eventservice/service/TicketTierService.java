package com.ticketflow.eventservice.service;

import com.ticketflow.eventservice.dto.request.TicketTierRequest;
import com.ticketflow.eventservice.entities.Event;
import com.ticketflow.eventservice.entities.EventStatus;
import com.ticketflow.eventservice.entities.TicketTier;
import com.ticketflow.eventservice.exceptions.BusinessException;
import com.ticketflow.eventservice.exceptions.ResourceNotFoundException;
import com.ticketflow.eventservice.repos.EventRepo;
import com.ticketflow.eventservice.repos.TicketTierRepo;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class TicketTierService {

    private final EventRepo eventRepo;
    private final TicketTierRepo ticketTierRepo;

    public TicketTierService(EventRepo eventRepo, TicketTierRepo ticketTierRepo) {
        this.eventRepo = eventRepo;
        this.ticketTierRepo = ticketTierRepo;
    }

    @Transactional(readOnly = true)
    public List<TicketTier> listPublic(Long eventId) {
        getPublishedEvent(eventId);
        return ticketTierRepo.findByEventIdOrderById(eventId);
    }

    @Transactional(readOnly = true)
    public TicketTier get(Long eventId, Long tierId) {
        return ticketTierRepo.findByIdAndEventId(tierId, eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket tier", tierId));
    }

    @Transactional(readOnly = true)
    public TicketTier getPublicById(Long tierId) {
        return ticketTierRepo.findById(tierId)
                .filter(tier -> tier.getEvent().getStatus() == EventStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket tier", tierId));
    }

    public TicketTier create(Long eventId, TicketTierRequest request, Long organizerId) {
        Event event = getEvent(eventId);
        requireOwner(event, organizerId);
        event.requireDraft("Ticket tiers can only be added to a draft event");
        validateRequest(request, event);
        long offered = event.getTicketTiers().stream().mapToLong(TicketTier::getQuantity).sum();
        if (offered + request.quantity() > event.getCapacity()) {
            throw new BusinessException("Ticket quantities cannot exceed the event capacity");
        }
        TicketTier tier = toTier(request);
        event.addTicketTier(tier);
        return ticketTierRepo.save(tier);
    }

    public TicketTier update(Long tierId, TicketTierRequest request, Long organizerId) {
        TicketTier tier = ticketTierRepo.findById(tierId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket tier", tierId));
        Event event = getEvent(tier.getEvent().getId());
        requireOwner(event, organizerId);
        event.requireDraft("Only ticket tiers of a draft event can be modified");
        validateRequest(request, event);
        long otherOffers = event.getTicketTiers().stream().filter(existing -> !existing.getId().equals(tierId))
                .mapToLong(TicketTier::getQuantity).sum();
        if (otherOffers + request.quantity() > event.getCapacity()) {
            throw new BusinessException("Ticket quantities cannot exceed the event capacity");
        }
        tier.update(request.name().trim(), request.description(), request.price(), request.quantity(),
                request.salesStartDate(), request.salesEndDate());
        event.refreshUpdatedAt();
        return tier;
    }

    public void delete(Long tierId, Long organizerId) {
        TicketTier tier = ticketTierRepo.findById(tierId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket tier", tierId));
        Event event = getEvent(tier.getEvent().getId());
        requireOwner(event, organizerId);
        event.requireDraft("Only ticket tiers of a draft event can be deleted");
        event.removeTicketTier(tier);
        ticketTierRepo.delete(tier);
    }

    private void requireOwner(Event event, Long organizerId) {
        if (!event.getOrganizerId().equals(organizerId)) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
        }
    }

    private Event getPublishedEvent(Long eventId) {
        return eventRepo.findWithDetailsByIdAndStatus(eventId, EventStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Published event", eventId));
    }

    private Event getEvent(Long eventId) {
        return eventRepo.findWithDetailsById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", eventId));
    }

    private void validateRequest(TicketTierRequest request, Event event) {
        if (request.price().signum() < 0 || !request.salesStartDate().isBefore(request.salesEndDate())
                || request.salesEndDate().isAfter(event.getStartDateTime())) {
            throw new BusinessException("Ticket tier price and sales dates are invalid");
        }
    }

    private TicketTier toTier(TicketTierRequest request) {
        return new TicketTier(request.name().trim(), request.description(), request.price(), request.quantity(),
                request.salesStartDate(), request.salesEndDate());
    }
}
