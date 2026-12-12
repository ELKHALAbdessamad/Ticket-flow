package com.ticketflow.mcpserver.model;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record McpResponse(
    String jsonrpc,
    Object result,
    McpError error,
    String id
) {}
