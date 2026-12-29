package com.ticketflow.bookingservice.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "customer-service", url = "${ticketflow.clients.customer-service.url:${CUSTOMER_SERVICE_URL:}}")
public interface CustomerServiceClient {

    @GetMapping("/api/v1/customers/by-email")
    CustomerDto getByEmail(@RequestParam String email);

    record CustomerDto(
            Long id,
            String email,
            String firstName,
            String lastName,
            Boolean active
    ) {}
}
