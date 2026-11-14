package com.ticketflow.bookingservice.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;

@Entity
@Table(name = "ticket_inventory", uniqueConstraints = @UniqueConstraint(
        name = "uk_inventory_event_tier", columnNames = {"event_id", "ticket_tier_id"}))
public class Inventory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "ticket_tier_id", nullable = false)
    private Long ticketTierId;

    @Column(nullable = false)
    private int totalQuantity;

    @Column(nullable = false)
    private int reservedQuantity;

    @Column(nullable = false)
    private int soldQuantity;

    @Version
    private Long version;

    protected Inventory() {
    }

    public Inventory(Long eventId, Long ticketTierId, int totalQuantity) {
        this.eventId = eventId;
        this.ticketTierId = ticketTierId;
        this.totalQuantity = totalQuantity;
    }

    public Long getId() { return id; }
    public Long getEventId() { return eventId; }
    public Long getTicketTierId() { return ticketTierId; }
    public int getTotalQuantity() { return totalQuantity; }
    public int getReservedQuantity() { return reservedQuantity; }
    public int getSoldQuantity() { return soldQuantity; }
    public int getAvailableQuantity() { return totalQuantity - reservedQuantity - soldQuantity; }
}
