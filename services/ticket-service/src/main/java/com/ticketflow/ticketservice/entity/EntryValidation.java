package com.ticketflow.ticketservice.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "entry_validations")
public class EntryValidation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "idempotency_key", nullable = false, unique = true, length = 100)
    private String idempotencyKey;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "ticket_group_id")
    private Long ticketGroupId;

    @Column(name = "actor_sub", nullable = false, length = 100)
    private String actorSub;

    @Column(name = "actor_name", nullable = false, length = 150)
    private String actorName;

    @Column(name = "mode", nullable = false, length = 20)
    private String mode;

    @Column(name = "consumed_count", nullable = false)
    private int consumedCount;

    @Column(name = "remaining_after", nullable = false)
    private int remainingAfter;

    @Column(name = "event_title", nullable = false, length = 150)
    private String eventTitle;

    @Column(name = "ticket_tier_name", nullable = false, length = 100)
    private String ticketTierName;

    @Column(name = "validated_at", nullable = false)
    private Instant validatedAt;

    protected EntryValidation() {
    }

    public EntryValidation(String idempotencyKey, Long eventId, Long bookingId, Long ticketGroupId,
                           String actorSub, String actorName, String mode, int consumedCount,
                           int remainingAfter, String eventTitle, String ticketTierName, Instant validatedAt) {
        this.idempotencyKey = idempotencyKey;
        this.eventId = eventId;
        this.bookingId = bookingId;
        this.ticketGroupId = ticketGroupId;
        this.actorSub = actorSub;
        this.actorName = actorName;
        this.mode = mode;
        this.consumedCount = consumedCount;
        this.remainingAfter = remainingAfter;
        this.eventTitle = eventTitle;
        this.ticketTierName = ticketTierName;
        this.validatedAt = validatedAt;
    }

    public Long getId() { return id; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public Long getEventId() { return eventId; }
    public Long getBookingId() { return bookingId; }
    public Long getTicketGroupId() { return ticketGroupId; }
    public String getActorSub() { return actorSub; }
    public String getActorName() { return actorName; }
    public String getMode() { return mode; }
    public int getConsumedCount() { return consumedCount; }
    public int getRemainingAfter() { return remainingAfter; }
    public String getEventTitle() { return eventTitle; }
    public String getTicketTierName() { return ticketTierName; }
    public Instant getValidatedAt() { return validatedAt; }
}
