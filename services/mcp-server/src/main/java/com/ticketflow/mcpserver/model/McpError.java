package com.ticketflow.mcpserver.model;

public record McpError(
    int code,
    String message,
    Object data
) {}
