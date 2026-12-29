package org.example.gateway;

import java.net.InetSocketAddress;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Lightweight in-memory per-IP sliding-window rate limiter for entry control and AI assistant routes.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RateLimitFilter implements WebFilter {

    private static final int ENTRY_LIMIT_PER_MIN = 120;
    private static final int ASSISTANT_LIMIT_PER_MIN = 30;
    private static final long WINDOW_SECONDS = 60L;

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String path = exchange.getRequest().getPath().value();
        int limit;
        String bucket;
        if (path.startsWith("/api/v1/entries/")) {
            limit = ENTRY_LIMIT_PER_MIN;
            bucket = "entries";
        } else if (path.startsWith("/api/assistant/")) {
            limit = ASSISTANT_LIMIT_PER_MIN;
            bucket = "assistant";
        } else {
            return chain.filter(exchange);
        }

        InetSocketAddress remote = exchange.getRequest().getRemoteAddress();
        String clientIp = remote != null && remote.getAddress() != null
                ? remote.getAddress().getHostAddress()
                : "unknown";
        String key = bucket + ":" + clientIp;
        long nowEpochSec = Instant.now().getEpochSecond();

        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || nowEpochSec - existing.windowStart >= WINDOW_SECONDS) {
                return new WindowCounter(nowEpochSec, 1);
            }
            return new WindowCounter(existing.windowStart, existing.count + 1);
        });

        if (counter.count > limit) {
            exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            exchange.getResponse().getHeaders().set("Retry-After", String.valueOf(WINDOW_SECONDS));
            return exchange.getResponse().setComplete();
        }
        return chain.filter(exchange);
    }

    private record WindowCounter(long windowStart, int count) {}
}
