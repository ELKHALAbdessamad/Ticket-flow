package com.ticketflow.ticketservice.service;

import com.ticketflow.ticketservice.dto.TicketRequest;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import com.ticketflow.ticketservice.dto.TicketResponse;
import com.ticketflow.ticketservice.exception.TicketException;
import java.util.ArrayList;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

@Component
public class BookingTicketListener {
    private final TicketService tickets;
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final RestClient bookings;
    private final RestClient customers;

    public BookingTicketListener(TicketService tickets, JdbcTemplate jdbc, JsonMapper json,
                                 RestClient.Builder http,
                                 @Value("${ticketflow.clients.booking-url:http://localhost:8083}") String bookingUrl,
                                 @Value("${ticketflow.clients.customer-url:http://localhost:8084}") String customerUrl) {
        this.tickets = tickets;
        this.jdbc = jdbc;
        this.json = json;
        bookings = http.clone().baseUrl(bookingUrl).build();
        customers = http.clone().baseUrl(customerUrl).build();
    }

    @Transactional
    @KafkaListener(topics = "ticketflow.booking.v1", groupId = "ticketflow-tickets",
            autoStartup = "${ticketflow.ticket.events.enabled:false}", properties = "auto.offset.reset=earliest")
    public void handle(String message) {
        BookingEvent event = json.readValue(message, BookingEvent.class);
        if ("BookingCancellationRequested".equals(event.type())) {
            decideCancellation(event.bookingId());
            return;
        }
        if (!"BookingConfirmed".equals(event.type()) && !"BookingCancelled".equals(event.type())) {
            return;
        }
        if ("BookingCancelled".equals(event.type())) {
            if (record(event.bookingId(), event.type())) {
                tickets.cancelTicketsForBooking(event.bookingId());
            }
            return;
        }
        issue(event.bookingId(), false);
    }

    @Transactional
    public List<TicketResponse> issueConfirmed(long bookingId) {
        return issue(bookingId, true);
    }

    private List<TicketResponse> issue(long bookingId, boolean manualRequest) {
        lockBooking(bookingId);
        if (hasDecision(bookingId, "TicketCancellationAccepted")) {
            return List.of();
        }
        if (!record(bookingId, "BookingConfirmed")) {
            return manualRequest ? tickets.getTicketsByBookingId(bookingId) : List.of();
        }
        Booking booking = bookings.get().uri("/api/v1/bookings/{id}", bookingId)
                .retrieve().body(Booking.class);
        if (!"CONFIRMED".equals(booking.status())) {
            if (manualRequest) {
                throw new TicketException("Booking must be confirmed before issuing tickets");
            }
            jdbc.update("DELETE FROM processed_booking_events WHERE booking_id = ? AND event_type = ?",
                    bookingId, "BookingConfirmed");
            return List.of();
        }
        Customer customer = customers.get().uri("/api/v1/customers/{id}", booking.customerId())
                .retrieve().body(Customer.class);
        List<TicketResponse> issued = new ArrayList<>();
        for (Line line : booking.lines()) {
            for (int seat = 1; seat <= line.quantity(); seat++) {
                String key = "booking-%d-%d-%d".formatted(bookingId, line.id(), seat);
                issued.add(tickets.generateTicket(new TicketRequest(bookingId, booking.customerId(), line.eventId(),
                        line.eventTitle(), customer.firstName() + " " + customer.lastName(), customer.email(),
                        line.ticketTierName(), key)));
            }
        }
        if (!issued.isEmpty()) {
            jdbc.update("""
                    UPDATE processed_booking_events SET ticket_event_pending = TRUE
                    WHERE booking_id = ? AND event_type = 'BookingConfirmed'
                    """, bookingId);
        }
        return issued;
    }

    private void decideCancellation(long bookingId) {
        lockBooking(bookingId);
        if (hasDecision(bookingId, "TicketCancellationAccepted")
                || hasDecision(bookingId, "TicketCancellationRejected")) {
            return;
        }
        boolean accepted = tickets.invalidateUnusedTickets(bookingId);
        jdbc.update("""
                INSERT INTO processed_booking_events (booking_id, event_type, ticket_event_pending)
                VALUES (?, ?, TRUE)
                """, bookingId, accepted ? "TicketCancellationAccepted" : "TicketCancellationRejected");
    }

    private boolean hasDecision(long bookingId, String decision) {
        return !jdbc.queryForList("""
                SELECT booking_id FROM processed_booking_events WHERE booking_id = ? AND event_type = ?
                """, Long.class, bookingId, decision).isEmpty();
    }

    private void lockBooking(long bookingId) {
        jdbc.update("""
                INSERT INTO processed_booking_events (booking_id, event_type) VALUES (?, 'BookingLock')
                ON DUPLICATE KEY UPDATE booking_id = booking_id
                """, bookingId);
    }

    private boolean record(long bookingId, String type) {
        return jdbc.update("INSERT IGNORE INTO processed_booking_events (booking_id, event_type) VALUES (?, ?)",
                bookingId, type) == 1;
    }

    record BookingEvent(long bookingId, String type) {}
    record Booking(long customerId, String status, List<Line> lines) {}
    record Line(long id, long eventId, String eventTitle, String ticketTierName, int quantity) {}
    record Customer(String firstName, String lastName, String email) {}
}
