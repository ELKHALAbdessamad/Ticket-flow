package com.ticketflow.bookingservice;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

@ActiveProfiles(value = "mysql", inheritProfiles = false)
@Import(BookingApiTest.ClockTestConfiguration.class)
@EnabledIfEnvironmentVariable(named = "TICKETFLOW_MYSQL_TEST", matches = "true")
class BookingMySqlTest extends BookingApiTest {
}
