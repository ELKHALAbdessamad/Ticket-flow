package com.ticketflow.bookingservice.dto.response;

import com.ticketflow.bookingservice.entities.BookingStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record OrganizerBookingRow(String bookingReference, Instant createdAt, BookingStatus status,
                                  String currency, Long quantity, BigDecimal totalAmount) {}
