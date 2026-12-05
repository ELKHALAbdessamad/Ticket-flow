package com.ticketflow.ticketservice.service;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.ticketflow.ticketservice.dto.TicketRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

class BookingTicketListenerTest {
    private static final String CONFIRMED = """
            {"eventId":"booking-1","bookingId":1,"type":"BookingConfirmed"}
            """;
    private static final String INSERT = "INSERT IGNORE INTO processed_booking_events (booking_id, event_type) VALUES (?, ?)";

    private final TicketService tickets = mock(TicketService.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final RestClient.Builder http = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(http).build();
    private final BookingTicketListener listener = new BookingTicketListener(
            tickets, jdbc, JsonMapper.builder().build(), http, "http://booking", "http://customer");

    @Test
    void issuesOneTicketPerSeatWithStableKeys() {
        when(jdbc.update(INSERT, 1L, "BookingConfirmed")).thenReturn(1, 0);
        server.expect(requestTo("http://booking/api/v1/bookings/1")).andRespond(withSuccess("""
                {"customerId":9,"status":"CONFIRMED","lines":[
                  {"id":13,"eventId":7,"eventTitle":"Jazz","ticketTierName":"Standard","quantity":2}
                ]}
                """, MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://customer/api/v1/customers/9")).andRespond(withSuccess("""
                {"firstName":"Sara","lastName":"Idrissi","email":"sara@example.test"}
                """, MediaType.APPLICATION_JSON));

        listener.handle(CONFIRMED);
        listener.handle(CONFIRMED);

        verify(tickets).generateTicket(new TicketRequest(1L, 9L, 7L, "Jazz", "Sara Idrissi",
                "sara@example.test", "Standard", "booking-1-13-1"));
        verify(tickets).generateTicket(new TicketRequest(1L, 9L, 7L, "Jazz", "Sara Idrissi",
                "sara@example.test", "Standard", "booking-1-13-2"));
        server.verify();
    }

    @Test
    void doesNotIssueTicketsForAnUnconfirmedBooking() {
        when(jdbc.update(INSERT, 1L, "BookingConfirmed")).thenReturn(1);
        server.expect(requestTo("http://booking/api/v1/bookings/1")).andRespond(withSuccess("""
                {"customerId":9,"status":"CANCELLED","lines":[]}
                """, MediaType.APPLICATION_JSON));
        listener.handle(CONFIRMED);
        verifyNoInteractions(tickets);
        server.verify();
    }

    @Test
    void cancelsTicketsOnceWhenTheEventIsRepeated() {
        when(jdbc.update(INSERT, 1L, "BookingCancelled")).thenReturn(1, 0);
        String cancelled = CONFIRMED.replace("BookingConfirmed", "BookingCancelled");

        listener.handle(cancelled);
        listener.handle(cancelled);

        verify(tickets).cancelTicketsForBooking(1L);
    }
}
