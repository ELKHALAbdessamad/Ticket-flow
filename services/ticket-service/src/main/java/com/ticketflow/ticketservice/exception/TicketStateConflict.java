package com.ticketflow.ticketservice.exception;

public class TicketStateConflict extends IllegalStateException {
    public TicketStateConflict(String message) {
        super(message);
    }
}
