package com.ticketflow.customerservice.repos;

import com.ticketflow.customerservice.entities.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

@Repository
public interface CustomerRepo extends JpaRepository<Customer, Long> {

    @Query(value = "select count(*) from customers where email = :email", nativeQuery = true)
    long countIncludingDeletedByEmail(String email);

    default boolean existsByEmail(String email) {
        return countIncludingDeletedByEmail(email) > 0;
    }

    Optional<Customer> findByEmailIgnoreCase(String email);
}
