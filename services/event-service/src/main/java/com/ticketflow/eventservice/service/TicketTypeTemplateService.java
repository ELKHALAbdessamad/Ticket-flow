package com.ticketflow.eventservice.service;

import com.ticketflow.eventservice.entities.TicketTypeTemplate;
import com.ticketflow.eventservice.repository.TicketTypeTemplateRepository;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class TicketTypeTemplateService {
    
    private final TicketTypeTemplateRepository repository;

    public TicketTypeTemplateService(TicketTypeTemplateRepository repository) {
        this.repository = repository;
    }

    public List<TicketTypeTemplate> getAll() {
        return repository.findAll();
    }

    public TicketTypeTemplate getById(Long id) {
        return repository.findById(id).orElseThrow(() -> 
            new IllegalArgumentException("Template not found: " + id));
    }

    public TicketTypeTemplate getByName(String name) {
        TicketTypeTemplate template = repository.findByName(name);
        if (template == null) {
            throw new IllegalArgumentException("Template not found: " + name);
        }
        return template;
    }

    public TicketTypeTemplate create(TicketTypeTemplate template) {
        return repository.save(template);
    }

    public TicketTypeTemplate update(Long id, TicketTypeTemplate template) {
        TicketTypeTemplate existing = getById(id);
        existing.setName(template.getName());
        existing.setDescription(template.getDescription());
        existing.setBasePricePercentage(template.getBasePricePercentage());
        return repository.save(existing);
    }

    public void delete(Long id) {
        repository.deleteById(id);
    }
}
