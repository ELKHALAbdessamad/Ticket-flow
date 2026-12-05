package com.ticketflow.customerservice.controllers;

import com.ticketflow.customerservice.clients.BookingServiceClient.BookingPage;
import com.ticketflow.customerservice.clients.BookingServiceClient.BookingStatistics;
import com.ticketflow.customerservice.dto.CustomerPreferences;
import com.ticketflow.customerservice.dto.CustomerRequest;
import com.ticketflow.customerservice.dto.UpdateCustomerPreferences;
import com.ticketflow.customerservice.service.CustomerBookingService;
import com.ticketflow.customerservice.dto.CustomerResponse;
import com.ticketflow.customerservice.service.CustomerService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping({"/api/v1/customers", "/api/customers"})
public class CustomerController {

    private final CustomerService service;

    private final CustomerBookingService bookings;

    public CustomerController(CustomerService service, CustomerBookingService bookings) {
        this.service = service;
        this.bookings = bookings;
    }

    @PostMapping
    ResponseEntity<CustomerResponse> create(@Valid @RequestBody CustomerRequest request) {
        CustomerResponse created = CustomerResponse.from(service.create(request));
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/{id}")
    CustomerResponse get(@PathVariable Long id) {
        return CustomerResponse.from(service.get(id));
    }

    @GetMapping("/by-email")
    CustomerResponse getByEmail(@RequestParam String email) {
        return CustomerResponse.from(service.getByEmail(email));
    }

    @GetMapping
    List<CustomerResponse> list() {
        return service.list().stream().map(CustomerResponse::from).toList();
    }

    @PutMapping("/{id}")
    CustomerResponse update(@PathVariable Long id, @Valid @RequestBody CustomerRequest request) {
        return CustomerResponse.from(service.update(id, request));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/preferences")
    CustomerPreferences getPreferences(@PathVariable Long id) {
        return service.getPreferences(id);
    }

    @PutMapping("/{id}/preferences")
    CustomerPreferences updatePreferences(@PathVariable Long id, @Valid @RequestBody UpdateCustomerPreferences request) {
        return service.updatePreferences(id, request);
    }

    @GetMapping("/{id}/bookings")
    BookingPage getBookings(@PathVariable Long id,
                            @RequestParam(defaultValue = "0") @Min(0) int page,
                            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return bookings.getBookings(id, page, size);
    }

    @GetMapping("/{id}/statistics")
    BookingStatistics getStatistics(@PathVariable Long id) {
        return bookings.getStatistics(id);
    }

    @PatchMapping("/{id}/activate")
    CustomerResponse activate(@PathVariable Long id) {
        return CustomerResponse.from(service.setActive(id, true));
    }

    @PatchMapping("/{id}/deactivate")
    CustomerResponse deactivate(@PathVariable Long id) {
        return CustomerResponse.from(service.setActive(id, false));
    }
}
