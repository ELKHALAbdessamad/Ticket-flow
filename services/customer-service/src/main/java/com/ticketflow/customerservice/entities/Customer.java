package com.ticketflow.customerservice.entities;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import org.hibernate.annotations.SQLRestriction;

@Entity
@Table(name = "customers", uniqueConstraints = @UniqueConstraint(name = "uk_customers_email", columnNames = "email"))
@SQLRestriction("deleted_at is null")
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String firstName;

    @Column(nullable = false)
    private String lastName;

    @Column(nullable = false)
    private String email;

    private String phone;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(nullable = false)
    private boolean active = true;

    private Instant deletedAt;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(nullable = false)
    private boolean emailNotifications = true;

    @Column(nullable = false)
    private boolean smsNotifications;

    @Column(nullable = false, length = 35)
    private String preferredLanguage = "fr";

    @ElementCollection
    @CollectionTable(name = "customer_favorite_categories", joinColumns = @JoinColumn(name = "customer_id"))
    @Column(name = "category_id", nullable = false)
    private Set<Long> favoriteCategoryIds = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "customer_favorite_cities", joinColumns = @JoinColumn(name = "customer_id"))
    @Column(name = "city", nullable = false, length = 100)
    private Set<String> favoriteCities = new HashSet<>();

    protected Customer() {
        // required by JPA
    }

    public Customer(String firstName, String lastName, String email, String phone) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.phone = phone;
    }

    public void update(String firstName, String lastName, String email, String phone) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.phone = phone;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public void markDeleted() {
        active = false;
        deletedAt = Instant.now();
    }

    public void updatePreferences(boolean emailNotifications, boolean smsNotifications, String preferredLanguage,
                                  Set<Long> favoriteCategoryIds, Set<String> favoriteCities) {
        this.emailNotifications = emailNotifications;
        this.smsNotifications = smsNotifications;
        this.preferredLanguage = preferredLanguage;
        this.favoriteCategoryIds.clear();
        this.favoriteCategoryIds.addAll(favoriteCategoryIds);
        this.favoriteCities.clear();
        this.favoriteCities.addAll(favoriteCities);
    }

    public boolean isActive() { return active; }
    public boolean isEmailNotifications() { return emailNotifications; }
    public boolean isSmsNotifications() { return smsNotifications; }
    public String getPreferredLanguage() { return preferredLanguage; }
    public Set<Long> getFavoriteCategoryIds() { return Set.copyOf(favoriteCategoryIds); }
    public Set<String> getFavoriteCities() { return Set.copyOf(favoriteCities); }

    public Long getId() { return id; }
    public String getFirstName() { return firstName; }
    public String getLastName() { return lastName; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public Instant getCreatedAt() { return createdAt; }
}
