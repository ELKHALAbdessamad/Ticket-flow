package com.ticketflow.notification;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.json.JsonMapper;

class NotificationInboxTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final NotificationInbox inbox = new NotificationInbox(jdbc, JsonMapper.builder().build());

    @Test
    void queuesConfirmationWithDatabaseDeduplication() {
        inbox.receive("""
                {"bookingId":17,"type":"BookingConfirmed"}
                """);
        verify(jdbc).update("""
                INSERT INTO notification_jobs (booking_id, kind) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE id = id
                """, 17L, "BookingConfirmed");
    }

    @Test
    void ignoresBookingExpiration() {
        inbox.receive("""
                {"bookingId":17,"type":"BookingExpired"}
                """);
        verifyNoInteractions(jdbc);
    }
}
