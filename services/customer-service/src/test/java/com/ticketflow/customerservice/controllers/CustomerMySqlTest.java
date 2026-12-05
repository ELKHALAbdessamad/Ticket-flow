package com.ticketflow.customerservice.controllers;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.test.context.ActiveProfiles;

@ActiveProfiles(value = "mysql", inheritProfiles = false)
@EnabledIfEnvironmentVariable(named = "TICKETFLOW_MYSQL_TEST", matches = "true")
class CustomerMySqlTest extends CustomerControllerTest {
}
