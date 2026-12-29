package com.ticketflow.eventservice.controllers;

import com.ticketflow.eventservice.dto.request.TicketTypeTemplateRequest;
import com.ticketflow.eventservice.dto.response.TicketTypeTemplateResponse;
import com.ticketflow.eventservice.entities.TicketTypeTemplate;
import com.ticketflow.eventservice.service.TicketTypeTemplateService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/v1/ticket-type-templates")
public class TicketTypeTemplateController {

    private final TicketTypeTemplateService service;

    public TicketTypeTemplateController(TicketTypeTemplateService service) {
        this.service = service;
    }

    @GetMapping
    public List<TicketTypeTemplateResponse> list() {
        return service.getAll().stream()
                .map(TicketTypeTemplateResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    public TicketTypeTemplateResponse get(@PathVariable Long id) {
        return TicketTypeTemplateResponse.from(service.getById(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<TicketTypeTemplateResponse> create(
            @Valid @RequestBody TicketTypeTemplateRequest request) {
        TicketTypeTemplate template = new TicketTypeTemplate(
                request.name(),
                request.description(),
                request.basePricePercentage());
        TicketTypeTemplate saved = service.create(template);
        TicketTypeTemplateResponse response = TicketTypeTemplateResponse.from(saved);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(saved.getId())
                .toUri();
        return ResponseEntity.created(location).body(response);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public TicketTypeTemplateResponse update(
            @PathVariable Long id,
            @Valid @RequestBody TicketTypeTemplateRequest request) {
        TicketTypeTemplate template = new TicketTypeTemplate(
                request.name(),
                request.description(),
                request.basePricePercentage());
        return TicketTypeTemplateResponse.from(service.update(id, template));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
