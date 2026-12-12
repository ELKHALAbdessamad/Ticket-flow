package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.clients.CustomerServiceClient;
import com.ticketflow.eventservice.dto.response.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin API controller - exposes aggregated data for administration panel
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final CustomerServiceClient customerClient;

    public AdminController(CustomerServiceClient customerClient) {
        this.customerClient = customerClient;
    }

    /**
     * GET /api/v1/admin/users - List all customers (users) with pagination
     * Requires ADMIN role
     */
    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<?>> getAllUsers(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        try {
            // Appel au Customer Service pour récupérer tous les clients
            List<?> allCustomers = customerClient.listAllCustomers();
            
            if (allCustomers == null) {
                allCustomers = List.of();
            }
            
            // Implémenter la pagination en mémoire
            int start = page * size;
            int end = Math.min(start + size, allCustomers.size());
            List<?> pageContent = allCustomers.subList(start, Math.max(start, end));
            
            Page<?> customerPage = new PageImpl<>(pageContent, 
                    PageRequest.of(page, size), 
                    allCustomers.size());
            
            return ResponseEntity.ok(PageResponse.from(customerPage.map(c -> c)));
        } catch (Exception e) {
            // Log l'erreur et retourner une page vide
            System.err.println("Error fetching users from Customer Service: " + e.getMessage());
            Page<?> emptyPage = new PageImpl<>(List.of(), 
                    PageRequest.of(page, size), 
                    0);
            return ResponseEntity.ok(PageResponse.from(emptyPage));
        }
    }
}
