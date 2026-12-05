package com.ticketflow.customerservice.clients;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "booking-service", url = "${ticketflow.clients.booking-service.url}")
public interface BookingServiceClient {

    @GetMapping("/api/v1/bookings/customer/{customerId}")
    BookingPage getBookings(@PathVariable("customerId") Long customerId, @RequestParam("page") int page,
                            @RequestParam("size") int size);

    @GetMapping("/api/v1/bookings/customer/{customerId}/statistics")
    BookingStatistics getStatistics(@PathVariable("customerId") Long customerId);

    record BookingPage(List<BookingSummary> content, int page, int size, long totalElements, int totalPages) {
    }

    record BookingSummary(Long id, String bookingReference, String status, BigDecimal totalAmount,
                          String currency, Instant createdAt, Instant expiresAt, Instant confirmedAt,
                          Instant cancelledAt, List<BookingLine> lines) {
    }

    record BookingLine(Long eventId, Long ticketTierId, String eventTitle, String ticketTierName,
                       BigDecimal unitPrice, int quantity, BigDecimal subtotal) {
    }

    record BookingStatistics(long confirmedBookings, long distinctBookedEvents,
                             Map<String, BigDecimal> totalSpentByCurrency) {
    }
}
