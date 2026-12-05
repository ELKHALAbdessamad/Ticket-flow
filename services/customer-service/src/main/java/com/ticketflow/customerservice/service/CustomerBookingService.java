package com.ticketflow.customerservice.service;

import com.ticketflow.customerservice.clients.BookingServiceClient;
import com.ticketflow.customerservice.clients.BookingServiceClient.BookingPage;
import com.ticketflow.customerservice.clients.BookingServiceClient.BookingStatistics;
import org.springframework.stereotype.Service;

@Service
public class CustomerBookingService {

    private final CustomerService customers;
    private final BookingServiceClient bookings;

    public CustomerBookingService(CustomerService customers, BookingServiceClient bookings) {
        this.customers = customers;
        this.bookings = bookings;
    }

    public BookingPage getBookings(Long customerId, int page, int size) {
        customers.requireCustomer(customerId);
        return bookings.getBookings(customerId, page, size);
    }

    public BookingStatistics getStatistics(Long customerId) {
        customers.requireCustomer(customerId);
        return bookings.getStatistics(customerId);
    }
}
