package com.ticketflow.eventservice.clients;

import java.time.Instant;
import java.util.List;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "customer-service", url = "${ticketflow.clients.customer-service.url:}")
public interface CustomerServiceClient {

    @GetMapping("/api/v1/customers/by-email")
    CustomerDto getByEmail(@RequestParam String email);

    @GetMapping("/api/v1/customers")
    List<CustomerDto> listAllCustomers();

    @org.springframework.web.bind.annotation.PostMapping("/api/v1/customers")
    CustomerDto create(@org.springframework.web.bind.annotation.RequestBody CreateCustomerRequest request);

    record CreateCustomerRequest(
            String firstName,
            String lastName,
            String email
    ) {}

    record CustomerDto(
            Long id,
            String email,
            String firstName,
            String lastName,
            Boolean active,
            Instant createdAt
    ) {}
}
