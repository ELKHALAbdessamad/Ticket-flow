package com.ticketflow.ticketservice.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;

@Entity
@Table(name = "ticket_groups", uniqueConstraints = {
    @UniqueConstraint(name = "uq_ticket_group_booking_event", columnNames = {"booking_id", "event_id"})
})
public class TicketGroup {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final HexFormat HEX = HexFormat.of().withUpperCase();

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_code", nullable = false, unique = true, length = 64)
    private String groupCode;

    @Column(name = "booking_id", nullable = false)
    private Long bookingId;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected TicketGroup() {
    }

    public TicketGroup(Long bookingId, Long eventId, Long customerId) {
        this.groupCode = generateOpaqueGroupCode();
        this.bookingId = bookingId;
        this.eventId = eventId;
        this.customerId = customerId;
        this.createdAt = Instant.now();
    }

    public static String generateOpaqueGroupCode() {
        byte[] bytes = new byte[16];
        RANDOM.nextBytes(bytes);
        return "GRP-" + HEX.formatHex(bytes);
    }

    public Long getId() { return id; }
    public String getGroupCode() { return groupCode; }
    public Long getBookingId() { return bookingId; }
    public Long getEventId() { return eventId; }
    public Long getCustomerId() { return customerId; }
    public Instant getCreatedAt() { return createdAt; }
}
