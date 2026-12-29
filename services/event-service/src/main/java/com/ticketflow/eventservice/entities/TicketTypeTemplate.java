package com.ticketflow.eventservice.entities;

import jakarta.persistence.*;

@Entity
@Table(name = "ticket_type_templates")
public class TicketTypeTemplate {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(nullable = false, unique = true, length = 100)
    private String name;
    
    @Column(length = 500)
    private String description;
    
    @Column(nullable = false)
    private Integer basePricePercentage = 100;

    public TicketTypeTemplate() {}

    public TicketTypeTemplate(String name, String description, Integer basePricePercentage) {
        this.name = name;
        this.description = description;
        this.basePricePercentage = basePricePercentage;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Integer getBasePricePercentage() { return basePricePercentage; }
    public void setBasePricePercentage(Integer basePricePercentage) { this.basePricePercentage = basePricePercentage; }
}
