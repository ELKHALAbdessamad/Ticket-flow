package com.ticketflow.customerservice.service;

import com.ticketflow.customerservice.dto.CustomerRequest;
import com.ticketflow.customerservice.dto.CustomerPreferences;
import com.ticketflow.customerservice.dto.UpdateCustomerPreferences;
import com.ticketflow.customerservice.entities.Customer;
import com.ticketflow.customerservice.exceptions.CustomerNotFoundException;
import com.ticketflow.customerservice.exceptions.DuplicateEmailException;
import com.ticketflow.customerservice.repos.CustomerRepo;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class CustomerService {

    private final CustomerRepo repo;

    public CustomerService(CustomerRepo repo) {
        this.repo = repo;
    }

    public Customer create(CustomerRequest request) {
        String email = normalize(request.email());
        if (repo.existsByEmail(email)) {
            throw new DuplicateEmailException(email);
        }
        return repo.save(new Customer(
                request.firstName(), request.lastName(), email, request.phone()));
    }

    @Transactional(readOnly = true)
    public Customer get(Long id) {
        return repo.findById(id).orElseThrow(() -> new CustomerNotFoundException(id));
    }

    @Transactional(readOnly = true)
    public Customer getByEmail(String email) {
        return repo.findByEmailIgnoreCase(normalize(email))
                .orElseThrow(() -> new CustomerNotFoundException(email));
    }

    @Transactional(readOnly = true)
    public List<Customer> list() {
        return repo.findAll();
    }

    public Customer update(Long id, CustomerRequest request) {
        Customer customer = get(id);
        String email = normalize(request.email());
        if (!customer.getEmail().equals(email) && repo.existsByEmail(email)) {
            throw new DuplicateEmailException(email);
        }
        customer.update(request.firstName(), request.lastName(), email, request.phone());
        return customer;
    }

    public void delete(Long id) {
        get(id).markDeleted();
    }

    public Customer setActive(Long id, boolean active) {
        Customer customer = get(id);
        customer.setActive(active);
        return customer;
    }

    @Transactional(readOnly = true)
    public CustomerPreferences getPreferences(Long id) {
        return CustomerPreferences.from(get(id));
    }

    public CustomerPreferences updatePreferences(Long id, UpdateCustomerPreferences request) {
        Customer customer = get(id);
        customer.updatePreferences(request.emailNotifications(), request.smsNotifications(),
                request.preferredLanguage(), request.favoriteCategoryIds(), request.favoriteCities());
        return CustomerPreferences.from(customer);
    }

    @Transactional(readOnly = true)
    public void requireCustomer(Long id) {
        get(id);
    }

    private String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
