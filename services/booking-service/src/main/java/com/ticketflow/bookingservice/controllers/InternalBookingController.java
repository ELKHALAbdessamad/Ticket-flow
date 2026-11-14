package com.ticketflow.bookingservice.controllers;

import com.ticketflow.bookingservice.dto.response.BookingResponse;
import com.ticketflow.bookingservice.service.BookingLifecycleService;
import jakarta.validation.constraints.Positive;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/internal/bookings")
public class InternalBookingController {

    private final BookingLifecycleService lifecycleService;

    public InternalBookingController(BookingLifecycleService lifecycleService) {
        this.lifecycleService = lifecycleService;
    }

    @PatchMapping("/{id}/confirm")
    public BookingResponse confirm(@PathVariable @Positive Long id) {
        return BookingResponse.from(lifecycleService.confirm(id));
    }

    @PatchMapping("/{id}/payment-failed")
    public BookingResponse paymentFailed(@PathVariable @Positive Long id) {
        return BookingResponse.from(lifecycleService.failPayment(id));
    }
}
