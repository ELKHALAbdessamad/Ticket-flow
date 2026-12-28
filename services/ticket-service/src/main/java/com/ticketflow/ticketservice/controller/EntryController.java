package com.ticketflow.ticketservice.controller;

import com.ticketflow.ticketservice.service.EntryControlService;
import com.ticketflow.ticketservice.service.EntryControlService.EntryAuditRow;
import com.ticketflow.ticketservice.service.EntryControlService.EntryEventStats;
import com.ticketflow.ticketservice.service.EntryControlService.EntryLookupResponse;
import com.ticketflow.ticketservice.service.EntryControlService.EntryMode;
import com.ticketflow.ticketservice.service.EntryControlService.EntryValidationResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/entries")
public class EntryController {

    private final EntryControlService entryControl;

    public EntryController(EntryControlService entryControl) {
        this.entryControl = entryControl;
    }

    @PostMapping("/lookup")
    public EntryLookupResponse lookup(@Valid @RequestBody LookupRequest request,
                                      @AuthenticationPrincipal Jwt principal) {
        return entryControl.lookup(request.code(), principal);
    }

    @PostMapping("/validate")
    public EntryValidationResponse validate(@Valid @RequestBody ValidateRequest request,
                                            @AuthenticationPrincipal Jwt principal) {
        return entryControl.validate(request.code(), request.mode(), request.idempotencyKey(), principal);
    }

    @GetMapping("/events/{eventId}/audit")
    public List<EntryAuditRow> auditForEvent(@PathVariable Long eventId,
                                             @AuthenticationPrincipal Jwt principal) {
        return entryControl.listAuditForEvent(eventId, principal);
    }

    @GetMapping("/events/{eventId}/stats")
    public EntryEventStats statsForEvent(@PathVariable Long eventId,
                                         @AuthenticationPrincipal Jwt principal) {
        return entryControl.getStatsForEvent(eventId, principal);
    }

    public record LookupRequest(@NotBlank @Size(max = 220) String code) {}

    public record ValidateRequest(
            @NotBlank @Size(max = 220) String code,
            EntryMode mode,
            @NotBlank @Size(max = 100) String idempotencyKey) {}
}
