package com.ticketflow.bookingservice.controllers;

import com.ticketflow.bookingservice.entities.BookingStatus;
import com.ticketflow.bookingservice.repos.BookingRepo;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/bookings")
public class AdminBookingController {

    private final BookingRepo bookings;

    public AdminBookingController(BookingRepo bookings) {
        this.bookings = bookings;
    }

    @GetMapping("/statistics")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public GlobalBookingStatistics statistics(@AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
        if (realm == null || !(realm.get("roles") instanceof Collection<?> roles)
                || !roles.contains("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        long confirmed = bookings.countByStatus(BookingStatus.CONFIRMED);
        long pending = bookings.countByStatus(BookingStatus.PENDING_PAYMENT);
        long cancelled = bookings.countByStatus(BookingStatus.CANCELLED);
        long expired = bookings.countByStatus(BookingStatus.EXPIRED);
        long failed = bookings.countByStatus(BookingStatus.PAYMENT_FAILED);
        long total = confirmed + pending + cancelled + expired + failed;
        long confirmedPlaces = bookings.sumQuantitiesByBookingStatus(BookingStatus.CONFIRMED);
        List<CurrencyAmount> revenue = bookings.sumGlobalTotalsByCurrency(BookingStatus.CONFIRMED).stream()
                .map(row -> new CurrencyAmount(row.getCurrency(), row.getTotal() == null ? BigDecimal.ZERO : row.getTotal()))
                .toList();
        return new GlobalBookingStatistics(total, confirmed, pending, cancelled, expired, failed,
                confirmedPlaces, revenue, Instant.now());
    }

    public record CurrencyAmount(String currency, BigDecimal amount) {}

    public record GlobalBookingStatistics(
            long totalBookings,
            long confirmedBookings,
            long pendingPaymentBookings,
            long cancelledBookings,
            long expiredBookings,
            long paymentFailedBookings,
            long confirmedPlaces,
            List<CurrencyAmount> confirmedRevenue,
            Instant generatedAt) {}
}
