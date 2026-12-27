package com.ticketflow.eventservice.clients;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@Component
public class KeycloakRolesClient {
    private static final ParameterizedTypeReference<List<Account>> ACCOUNTS = new ParameterizedTypeReference<>() {};
    private static final ParameterizedTypeReference<List<Role>> ROLES = new ParameterizedTypeReference<>() {};

    private final RestClient admin;
    private final RestClient oauth;
    private final String clientId;
    private final String clientSecret;
    private Token token;
    private Instant refreshAt = Instant.EPOCH;

    public KeycloakRolesClient(
            @Value("${ticketflow.keycloak.admin.realm-url}") String realmUrl,
            @Value("${ticketflow.keycloak.admin.client-id}") String clientId,
            @Value("${ticketflow.keycloak.admin.client-secret}") String clientSecret) {
        String url = realmUrl.replaceFirst("/+$", "");
        int realmPath = url.lastIndexOf("/realms/");
        if (realmPath < 0) throw new IllegalArgumentException("Keycloak realm URL must end in /realms/{realm}");
        URI uri = URI.create(url);
        if (uri.getHost() == null || uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null) {
            throw new IllegalArgumentException("Invalid Keycloak realm URL");
        }
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3)).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        oauth = RestClient.builder().requestFactory(factory).baseUrl(url).build();
        admin = RestClient.builder().requestFactory(factory)
                .baseUrl(url.substring(0, realmPath) + "/admin" + url.substring(realmPath)).build();
        this.clientId = clientId;
        this.clientSecret = clientSecret;
    }

    public List<Account> accounts(int first, int max, String search) {
        var request = admin.get().uri(builder -> {
            builder.path("/users").queryParam("first", first).queryParam("max", max);
            if (!search.isBlank()) builder.queryParam("search", "{search}");
            return search.isBlank() ? builder.build() : builder.build(search);
        });
        return send(() -> request.headers(headers -> headers.setBearerAuth(accessToken()))
                .retrieve().body(ACCOUNTS), false);
    }

    public long count(String search) {
        var request = admin.get().uri(builder -> search.isBlank()
                ? builder.path("/users/count").build()
                : builder.path("/users/count").queryParam("search", "{search}").build(search));
        return send(() -> request.headers(headers -> headers.setBearerAuth(accessToken()))
                .retrieve().body(Long.class), false);
    }

    public Account account(String id) {
        return send(() -> admin.get().uri("/users/{id}", id).headers(h -> h.setBearerAuth(accessToken()))
                .retrieve().body(Account.class), true);
    }

    public List<Role> roles(String id, boolean effective) {
        String path = "/users/{id}/role-mappings/realm" + (effective ? "/composite" : "");
        return send(() -> admin.get().uri(path, id).headers(h -> h.setBearerAuth(accessToken()))
                .retrieve().body(ROLES), true);
    }

    public Role role(String name) {
        return send(() -> admin.get().uri("/roles/{name}", name).headers(h -> h.setBearerAuth(accessToken()))
                .retrieve().body(Role.class), false);
    }

    public void changeRole(String id, Role role, boolean grant) {
        send(() -> admin.method(grant ? HttpMethod.POST : HttpMethod.DELETE)
                .uri("/users/{id}/role-mappings/realm", id)
                .headers(h -> h.setBearerAuth(accessToken()))
                .contentType(MediaType.APPLICATION_JSON).body(List.of(role)).retrieve().toBodilessEntity(), true);
    }

    public List<Account> membersOfRole(String roleName) {
        return send(() -> admin.get().uri("/roles/{name}/users", roleName)
                .headers(h -> h.setBearerAuth(accessToken()))
                .retrieve().body(ACCOUNTS), false);
    }

    public String createAccount(String username, String email, String firstName, String lastName,
                                String password, boolean temporaryPassword) {
        var credential = new java.util.LinkedHashMap<String, Object>();
        credential.put("type", "password");
        credential.put("value", password);
        credential.put("temporary", temporaryPassword);

        var body = new java.util.LinkedHashMap<String, Object>();
        body.put("username", username);
        body.put("email", email);
        body.put("emailVerified", true);
        body.put("firstName", firstName);
        body.put("lastName", lastName);
        body.put("enabled", true);
        body.put("credentials", List.of(credential));

        try {
            var response = admin.post().uri("/users")
                    .headers(h -> h.setBearerAuth(accessToken()))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            URI location = response.getHeaders().getLocation();
            if (location != null) {
                String path = location.getPath();
                int idx = path.lastIndexOf('/');
                if (idx >= 0 && idx + 1 < path.length()) {
                    return path.substring(idx + 1);
                }
            }
            List<Account> matches = accounts(0, 5, username);
            return matches.stream()
                    .filter(a -> username.equalsIgnoreCase(a.username()))
                    .map(Account::id)
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Identifiant Keycloak introuvable après création"));
        } catch (RestClientResponseException error) {
            int status = error.getStatusCode().value();
            if (status == 409) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce nom d’utilisateur ou cet e-mail existe déjà dans Keycloak");
            }
            if (status == 401 || status == 403) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Permissions du compte de service Keycloak insuffisantes");
            }
            if (status == 400) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Données du compte invalides (vérifiez le mot de passe et l’e-mail)");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Échec de la création du compte Keycloak");
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service Keycloak indisponible");
        }
    }

    public void deleteAccount(String id) {
        send(() -> admin.delete().uri("/users/{id}", id)
                .headers(h -> h.setBearerAuth(accessToken()))
                .retrieve()
                .toBodilessEntity(), true);
    }

    private synchronized String accessToken() {
        if (clientId.isBlank() || clientSecret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Compte de service Keycloak non configuré");
        }
        if (token != null && Instant.now().isBefore(refreshAt)) return token.access_token();
        var form = new LinkedMultiValueMap<String, String>();
        form.add("grant_type", "client_credentials");
        token = send(() -> oauth.post().uri("/protocol/openid-connect/token")
                .headers(h -> h.setBasicAuth(clientId, clientSecret))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(Token.class), false);
        if (token.access_token() == null || token.access_token().isBlank()) {
            token = null;
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Jeton de service Keycloak invalide");
        }
        refreshAt = Instant.now().plusSeconds(Math.max(0, token.expires_in() - 15));
        return token.access_token();
    }

    private static <T> T send(java.util.function.Supplier<T> request, boolean userResource) {
        try {
            T value = request.get();
            if (value == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Réponse Keycloak vide");
            return value;
        } catch (RestClientResponseException error) {
            int status = error.getStatusCode().value();
            if (userResource && status == 404) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte Keycloak introuvable");
            }
            if (status == 401 || status == 403) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Permissions du compte de service Keycloak insuffisantes");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Échec de l’opération Keycloak");
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service Keycloak indisponible");
        }
    }

    private record Token(String access_token, long expires_in) {}
    public record Account(String id, String username, String email, String firstName, String lastName,
                          boolean enabled, Long createdTimestamp, String serviceAccountClientId) {}
    public record Role(String id, String name, boolean composite) {}
}
