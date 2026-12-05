package com.ticketflow.ticketservice.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "tickets", indexes = {
    @Index(name = "idx_ticket_code", columnList = "ticket_code", unique = true),
    @Index(name = "idx_booking_id", columnList = "booking_id"),
    @Index(name = "idx_status", columnList = "status")
})
public class Ticket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String ticketCode;

    @Column(nullable = false)
    private Long bookingId;

    @Column(nullable = false)
    private Long customerId;

    @Column(nullable = false)
    private Long eventId;

    @Column(nullable = false, length = 100)
    private String eventTitle;

    @Column(nullable = false, length = 100)
    private String customerName;

    @Column(nullable = false, length = 150)
    private String customerEmail;

    @Column(nullable = false, length = 50)
    private String ticketTierName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TicketStatus status;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String qrCodeData;

    @Column
    private Instant issuedAt;

    @Column
    private Instant validatedAt;

    @Column(length = 36)
    private String idempotencyKey;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;

    protected Ticket() {
    }

    public Ticket(Long bookingId, Long customerId, Long eventId, String eventTitle,
                  String customerName, String customerEmail, String ticketTierName,
                  String idempotencyKey) {
        this.ticketCode = generateTicketCode();
        this.bookingId = bookingId;
        this.customerId = customerId;
        this.eventId = eventId;
        this.eventTitle = eventTitle;
        this.customerName = customerName;
        this.customerEmail = customerEmail;
        this.ticketTierName = ticketTierName;
        this.status = TicketStatus.ISSUED;
        this.idempotencyKey = idempotencyKey;
        this.issuedAt = Instant.now();
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    private String generateTicketCode() {
        return "TKT-" + java.util.UUID.randomUUID().toString().substring(0, 13).toUpperCase();
    }

    public void validate(Instant validationTime) {
        if (this.status == TicketStatus.VALIDATED) {
            throw new com.ticketflow.ticketservice.exception.TicketStateConflict("Ticket already validated at " + this.validatedAt);
        }
        if (this.status == TicketStatus.CANCELLED) {
            throw new com.ticketflow.ticketservice.exception.TicketStateConflict("Cannot validate cancelled ticket");
        }
        this.status = TicketStatus.VALIDATED;
        this.validatedAt = validationTime;
        this.updatedAt = validationTime;
    }

    public void cancel(Instant cancellationTime) {
        if (this.status == TicketStatus.VALIDATED) {
            throw new IllegalStateException("Cannot cancel validated ticket");
        }
        this.status = TicketStatus.CANCELLED;
        this.updatedAt = cancellationTime;
    }

    public void setQrCodeData(String qrCodeData) {
        this.qrCodeData = qrCodeData;
    }

    // Getters
    public Long getId() { return id; }
    public String getTicketCode() { return ticketCode; }
    public Long getBookingId() { return bookingId; }
    public Long getCustomerId() { return customerId; }
    public Long getEventId() { return eventId; }
    public String getEventTitle() { return eventTitle; }
    public String getCustomerName() { return customerName; }
    public String getCustomerEmail() { return customerEmail; }
    public String getTicketTierName() { return ticketTierName; }
    public TicketStatus getStatus() { return status; }
    public String getQrCodeData() { return qrCodeData; }
    public Instant getIssuedAt() { return issuedAt; }
    public Instant getValidatedAt() { return validatedAt; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
