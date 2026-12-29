package com.ticketflow.eventservice.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.springframework.jdbc.UncategorizedSQLException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

// Reuse the HTTP lifecycle tests against Flyway's real MySQL schema.
@ActiveProfiles(value = "mysql", inheritProfiles = false)
@EnabledIfEnvironmentVariable(named = "TICKETFLOW_MYSQL_TEST", matches = "true")
@Transactional
class EventMySqlTest extends EventControllerTest {

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void appliesMigrationAndUsesMySql() {
        assertThat(jdbc.queryForObject("SELECT VERSION()", String.class)).startsWith("8.4.");
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = 1 AND version = '2'", Integer.class)).isEqualTo(1);
    }

    @Test
    @Transactional
    void enforcesUniqueNamesAndPositiveCapacity() {
        String name = "constraint-" + UUID.randomUUID();
        jdbc.update("INSERT INTO categories(name) VALUES (?)", name);
        assertThatThrownBy(() -> jdbc.update("INSERT INTO categories(name) VALUES (?)", name))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO venues(name,address,city,country,capacity) VALUES ('test','test','test','test',0)"))
                .isInstanceOfSatisfying(UncategorizedSQLException.class,
                        exception -> assertThat(exception.getSQLException().getErrorCode()).isEqualTo(3819));
    }

    @Test
    @Transactional
    void rejectsOrphanTicketTier() {
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO ticket_tiers(event_id,name,price,quantity,sales_start_date,sales_end_date)
                VALUES (-1,'orphan',10.00,1,'2030-01-01','2030-01-02')
                """))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
