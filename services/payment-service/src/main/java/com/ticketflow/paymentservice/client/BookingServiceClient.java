package com.ticketflow.paymentservice.client;

import com.ticketflow.paymentservice.dto.BookingResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(
        name = "booking-service",
        primary = false,
        url = "${services.booking-service.url:http://localhost:8083}"
)
public interface BookingServiceClient {
    
    @GetMapping("/api/v1/bookings/{bookingId}")
    BookingResponse getBooking(@PathVariable("bookingId") Long bookingId);
    
    @PatchMapping("/api/v1/internal/bookings/{bookingId}/confirm")
    BookingResponse confirmBooking(@PathVariable("bookingId") Long bookingId);
    
    @PatchMapping("/api/v1/internal/bookings/{bookingId}/payment-failed")
    BookingResponse paymentFailed(@PathVariable("bookingId") Long bookingId);
    
    @PatchMapping("/api/v1/bookings/{bookingId}/cancel")
    BookingResponse cancelBooking(@PathVariable("bookingId") Long bookingId);
}

