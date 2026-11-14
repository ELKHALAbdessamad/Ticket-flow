package com.ticketflow.bookingservice.service;

import com.ticketflow.bookingservice.entities.Booking;
import org.springframework.stereotype.Service;

@Service
public class BookingCancellationService {

    private final BookingLifecycleService lifecycleService;

    public BookingCancellationService(BookingLifecycleService lifecycleService) {
        this.lifecycleService = lifecycleService;
    }

    public Booking cancel(Long bookingId) {
        return lifecycleService.cancel(bookingId);
    }
}
