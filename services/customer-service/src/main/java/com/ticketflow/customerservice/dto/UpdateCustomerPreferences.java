package com.ticketflow.customerservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record UpdateCustomerPreferences(
        @NotNull Boolean emailNotifications,
        @NotNull Boolean smsNotifications,
        @NotNull @Size(max = 35) @Pattern(regexp = "[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*") String preferredLanguage,
        @NotNull @Size(max = 50) Set<@NotNull @Positive Long> favoriteCategoryIds,
        @NotNull @Size(max = 50) Set<@NotBlank @Size(max = 100) String> favoriteCities) {
}
