package com.ticketflow.customerservice.dto;

import com.ticketflow.customerservice.entities.Customer;
import java.util.Set;

public record CustomerPreferences(
        boolean emailNotifications,
        boolean smsNotifications,
        String preferredLanguage,
        Set<Long> favoriteCategoryIds,
        Set<String> favoriteCities) {

    public static CustomerPreferences from(Customer customer) {
        return new CustomerPreferences(customer.isEmailNotifications(), customer.isSmsNotifications(),
                customer.getPreferredLanguage(), customer.getFavoriteCategoryIds(), customer.getFavoriteCities());
    }
}
