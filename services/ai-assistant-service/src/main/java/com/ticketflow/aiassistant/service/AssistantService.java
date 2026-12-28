package com.ticketflow.aiassistant.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ticketflow.aiassistant.client.LlmClient;
import com.ticketflow.aiassistant.client.McpClient;
import com.ticketflow.aiassistant.model.Conversation;
import com.ticketflow.aiassistant.model.Message;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.text.Normalizer;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AssistantService {
    private static final DateTimeFormatter EVENT_DATE =
            DateTimeFormatter.ofPattern("EEEE dd/MM/yyyy 'à' HH:mm", Locale.FRENCH)
                    .withZone(ZoneId.of("Europe/Paris"));

    private static final Set<String> STOP_WORDS = Set.of(
            "le", "la", "les", "un", "une", "des", "du", "de", "d", "l", "et", "ou", "en", "au", "aux",
            "ce", "cet", "cette", "ces", "mon", "ma", "mes", "ton", "ta", "tes", "son", "sa", "ses",
            "je", "tu", "il", "elle", "on", "nous", "vous", "ils", "elles", "me", "moi", "mois", "lui",
            "donne", "donner", "donnes", "montre", "montrer", "affiche", "afficher", "liste", "lister",
            "trouve", "trouver", "cherche", "chercher", "voir", "saber", "savoir", "connaître", "connaitre",
            "veux", "voudrais", "peux", "pouvez", "est", "sont", "etre", "avoir", "avez", "ya", "y", "a",
            "pour", "avec", "dans", "sur", "sans", "par", "plus", "moins", "tout", "tous", "toute", "toutes",
            "quel", "quels", "quelle", "quelles", "quand", "comment", "combien", "pourquoi", "qui", "quoi",
            "bonjour", "salut", "hello", "bonsoir", "merci", "stp", "svp", "sil", "plait", "aide", "aider",
            "evenement", "evenements", "event", "events", "concert", "concerts", "publie", "publies",
            "publiee", "publiees", "disponible", "disponibles", "place", "places", "ticketflow",
            "date", "dates", "heure", "heures", "horaire", "horaires", "jour", "jours", "agenda", "planning",
            "prix", "tarif", "tarifs", "cout", "coute", "cher", "budget", "euro", "euros", "eur",
            "lieu", "lieux", "salle", "adresse", "ville", "passer", "passe", "trouvent", "detail", "details",
            "info", "infos", "information", "informations", "site", "web", "catalogue", "programme",
            "billets", "billet", "tickets", "ticket", "reservation", "reservations"
    );

    private record KbChunk(String topic, List<String> keywords, String answer) {}

    private static final List<KbChunk> KB_CHUNKS = List.of(
            new KbChunk("pdf",
                    List.of("pdf", "telecharger", "imprimer", "download", "vertical", "billet", "qr"),
                    "Pour télécharger votre billet PDF vertical avec QR code officiel :\n"
                            + "• Ouvrez /billets\n"
                            + "• Cliquez sur « Voir le détail du billet » (ou « Voir le détail du pass » pour un groupe)\n"
                            + "• Cliquez sur « Télécharger le billet PDF ».\n"
                            + "Un reçu A4 est aussi disponible dans /reservations."),
            new KbChunk("groupe",
                    List.of("groupe", "plusieurs", "grp", "pass", "valider", "partiel", "famille", "amis"),
                    "Pour une commande de plusieurs places, TicketFlow génère un pass de groupe unique (code GRP-…) en plus des billets individuels.\n"
                            + "À l’entrée, l’agent peut valider 1 entrée à la fois ou toutes les places restantes d’un seul clic. Retrouvez vos codes sur /billets."),
            new KbChunk("annulation",
                    List.of("annuler", "annulation", "rembourser", "remboursement", "cancel"),
                    "Pour annuler une réservation éligible, ouvrez /reservations puis cliquez sur « Annuler la réservation ».\n"
                            + "Les billets associés sont immédiatement désactivés au contrôle d’entrée."),
            new KbChunk("profil",
                    List.of("profil", "compte", "mot de passe", "password", "email", "nom", "prenom"),
                    "Votre profil et vos préférences de rappel (J-1 / H-2) sont accessibles sur /compte.\n"
                            + "La modification des informations personnelles passe par Keycloak en toute sécurité."),
            new KbChunk("agenda",
                    List.of("agenda", "calendrier", "ics", "planning", "outlook", "google calendar"),
                    "Vous pouvez consulter le calendrier mensuel complet sur /agenda et exporter n’importe quel événement au format .ics depuis sa fiche ou depuis /billets."),
            new KbChunk("controle",
                    List.of("agent", "entree", "scan", "scanner", "camera", "code", "controle"),
                    "Le contrôle d’entrée s’effectue sur /controle-entrees par un organisateur propriétaire ou un Agent d’entrée affecté.\n"
                            + "La saisie manuelle du code (TKT-… ou GRP-…) est prioritaire ; la caméra reste optionnelle sur mobile compatible.")
    );

    private final ObjectMapper mapper = new ObjectMapper();
    private final ConversationService conversationService;
    private final LlmClient llmClient;
    private final McpClient mcpClient;

    public AssistantService(ConversationService conversationService, LlmClient llmClient, McpClient mcpClient) {
        this.conversationService = conversationService;
        this.llmClient = llmClient;
        this.mcpClient = mcpClient;
    }

    public Mono<Message> processMessage(String userId, String conversationId, String userMessage, String accessToken) {
        return getConversationHistory(userId, conversationId).flatMap(conversation -> {
            if (userMessage == null || userMessage.isBlank() || userMessage.length() > 1000) {
                return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message invalide"));
            }
            conversation.addMessage(Message.user(userMessage));
            String normalized = normalize(userMessage);

            Mono<String> reply;
            if (isBookingIntent(normalized)) {
                reply = mcpClient.callTool("get_my_bookings", Map.of("size", 10), accessToken)
                        .flatMap(this::readResult)
                        .map(bookings -> formatBookings(bookings, normalized))
                        .onErrorReturn("Impossible de récupérer vos réservations pour le moment. Ouvrez /reservations pour les consulter.");
            } else if (isGreetingOnly(normalized)) {
                reply = Mono.just("Bonjour ! Je suis l’assistant TicketFlow (connecté au catalogue en temps réel).\n"
                        + "Vous pouvez me demander :\n"
                        + "• « Donne-moi les dates des événements »\n"
                        + "• « Quels sont les tarifs du Jazz au crépuscule ? »\n"
                        + "• « Voir mes réservations »\n"
                        + "• « Comment télécharger mon billet PDF ? »\n\n"
                        + "Raccourcis : /evenements · /agenda · /reservations · /billets");
            } else {
                // Always run real RAG over the live catalog + KB chunks
                reply = answerWithRag(userMessage, normalized, accessToken, conversation);
            }

            return reply.map(answer -> {
                Message message = Message.assistant(answer);
                conversation.addMessage(message);
                return message;
            });
        });
    }

    private Mono<String> answerWithRag(String rawQuestion, String normalized, String accessToken, Conversation conversation) {
        KbChunk bestKb = findBestKbChunk(normalized);
        boolean strongKbQuestion = bestKb != null && !mentionsCatalogIntent(normalized);

        return mcpClient.callTool("search_public_events", Map.of("keyword", "", "size", 20), accessToken)
                .flatMap(this::readResult)
                .map(allEvents -> {
                    List<JsonNode> catalog = new ArrayList<>();
                    allEvents.forEach(catalog::add);
                    return buildRagContextAndFallback(rawQuestion, normalized, catalog, bestKb, strongKbQuestion);
                })
                .onErrorResume(err -> {
                    if (bestKb != null) {
                        return Mono.just(new RagResult(bestKb.answer(), bestKb.answer()));
                    }
                    return Mono.just(new RagResult(
                            "Aucun événement récupéré (service catalogue indisponible).",
                            "Le catalogue est temporairement indisponible. Vous pouvez consulter /evenements ou /agenda directement."));
                })
                .flatMap(rag -> {
                    // For structured dates/prices/venue listings or exact FAQ answers, return the
                    // deterministic RAG answer immediately (<200 ms, zero hallucination, clickable links).
                    if (strongKbQuestion || isStructuredCatalogQuery(normalized) || !llmClient.isConfigured()) {
                        return Mono.just(rag.groundedFallback());
                    }
                    String systemPrompt = "Tu es l’assistant TicketFlow. Réponds en français, de façon concise (2 à 4 phrases max), "
                            + "en t’appuyant UNIQUEMENT sur les données TicketFlow fournies dans le message utilisateur. "
                            + "N’affirme jamais ne pas avoir accès au catalogue : les données sont fournies ci-dessous. "
                            + "Cite les chemins utiles (/events/ID, /evenements, /agenda, /billets).";
                    String userWithContext = "=== DONNÉES OFFICIELLES TICKETFLOW ===\n"
                            + rag.context()
                            + "\n=== QUESTION UTILISATEUR ===\n"
                            + rawQuestion;
                    return llmClient.chat(List.of(
                                    Map.of("role", "system", "content", systemPrompt),
                                    Map.of("role", "user", "content", userWithContext)))
                            .map(String::strip)
                            .filter(text -> !text.isBlank())
                            .onErrorReturn(rag.groundedFallback());
                });
    }

    private RagResult buildRagContextAndFallback(String rawQuestion,
                                                 String normalized,
                                                 List<JsonNode> catalog,
                                                 KbChunk bestKb,
                                                 boolean strongKbQuestion) {
        if (strongKbQuestion && bestKb != null) {
            return new RagResult("FAQ : " + bestKb.answer(), bestKb.answer());
        }

        List<String> queryTerms = extractQueryTerms(normalized);
        List<JsonNode> matched = rankEvents(catalog, queryTerms);
        boolean usedAllFallback = false;
        if (matched.isEmpty()) {
            matched = catalog;
            usedAllFallback = true;
        }

        StringBuilder ctx = new StringBuilder();
        ctx.append("Nombre total d’événements publiés : ").append(catalog.size()).append("\n");
        Map<String, Long> byCity = catalog.stream()
                .map(ev -> ev.path("venue").path("city").asText("").trim())
                .filter(c -> !c.isBlank())
                .collect(Collectors.groupingBy(c -> c, Collectors.counting()));
        if (!byCity.isEmpty()) {
            String summary = byCity.entrySet().stream()
                    .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                    .map(e -> e.getKey() + " (" + e.getValue() + ")")
                    .collect(Collectors.joining(", "));
            ctx.append("Répartition par ville : ").append(summary).append("\n");
        }
        ctx.append("Événements pertinents :\n");
        for (JsonNode ev : matched.stream().limit(12).toList()) {
            ctx.append(describeEventForContext(ev)).append("\n");
        }
        if (bestKb != null) {
            ctx.append("\nDocumentation TicketFlow :\n").append(bestKb.answer()).append("\n");
        }

        String fallback = formatGroundedAnswer(normalized, matched, catalog.size(), queryTerms, usedAllFallback, bestKb);
        return new RagResult(ctx.toString(), fallback);
    }

    private List<JsonNode> rankEvents(List<JsonNode> catalog, List<String> queryTerms) {
        if (queryTerms.isEmpty()) {
            return catalog;
        }
        record Scored(JsonNode node, int score) {}
        List<Scored> scored = new ArrayList<>();
        for (JsonNode ev : catalog) {
            String haystack = normalize(
                    ev.path("title").asText("") + " "
                            + ev.path("description").asText("") + " "
                            + ev.path("category").path("name").asText("") + " "
                            + ev.path("venue").path("name").asText("") + " "
                            + ev.path("venue").path("city").asText("") + " "
                            + ev.path("venue").path("address").asText(""));
            int score = 0;
            for (String term : queryTerms) {
                if (haystack.contains(term)) {
                    score += 3;
                } else if (term.length() >= 4 && haystack.contains(term.substring(0, term.length() - 1))) {
                    score += 2;
                } else if (term.length() >= 4 && hasFuzzyMatch(haystack, term)) {
                    score += 1;
                }
            }
            if (score > 0) {
                scored.add(new Scored(ev, score));
            }
        }
        scored.sort(Comparator.comparingInt(Scored::score).reversed());
        return scored.stream().map(Scored::node).toList();
    }

    private String formatGroundedAnswer(String normalized,
                                        List<JsonNode> events,
                                        int totalPublished,
                                        List<String> queryTerms,
                                        boolean usedAllFallback,
                                        KbChunk bestKb) {
        if (events.isEmpty()) {
            if (bestKb != null) {
                return bestKb.answer();
            }
            return "Aucun événement publié n’est actuellement disponible dans le catalogue. Revenez bientôt sur /evenements.";
        }

        boolean askDates = containsAny(normalized, "date", "dates", "quand", "heure", "horaire", "horaires", "jour", "agenda", "planning", "calendrier");
        boolean askPrices = containsAny(normalized, "prix", "tarif", "tarifs", "cout", "coute", "cher", "euro", "budget", "combien");
        boolean askVenue = containsAny(normalized, "ou", "lieu", "lieux", "salle", "adresse", "ville", "capacite");
        boolean askCount = containsAny(normalized, "combien", "nombre") && !askPrices;

        List<String> lines = new ArrayList<>();
        if (askCount) {
            lines.add("Il y a actuellement " + totalPublished + " événement(s) publié(s) sur TicketFlow :");
        } else if (askDates) {
            lines.add("Voici les dates et horaires des événements publiés :");
        } else if (askPrices) {
            lines.add("Voici les tarifs des événements publiés :");
        } else if (askVenue) {
            lines.add("Voici les lieux des événements publiés :");
        } else if (usedAllFallback && !queryTerms.isEmpty()) {
            lines.add("Je n’ai pas trouvé de correspondance exacte pour « " + String.join(" ", queryTerms)
                    + " », mais voici les événements publiés actuellement :");
        } else {
            lines.add("Événements publiés :");
        }

        for (JsonNode ev : events.stream().limit(8).toList()) {
            long id = ev.path("id").asLong(0);
            String title = ev.path("title").asText("Événement");
            String dateStr = formatIsoDate(ev.path("startDateTime").asText(""));
            String city = ev.path("venue").path("city").asText("");
            String venueName = ev.path("venue").path("name").asText("");
            String link = id > 0 ? " (/events/" + id + ")" : "";
            String tiersText = summarizeTiers(ev.path("ticketTiers"));

            if (askPrices) {
                lines.add("• " + title + " — " + (tiersText.isBlank() ? "Tarifs à venir" : tiersText) + link);
            } else if (askVenue) {
                String place = List.of(venueName, city).stream().filter(s -> !s.isBlank()).collect(Collectors.joining(", "));
                int cap = ev.path("venue").path("capacity").asInt(0);
                lines.add("• " + title + " — " + (place.isBlank() ? "Lieu à confirmer" : place)
                        + (cap > 0 ? " (" + cap + " places)" : "") + link);
            } else if (askDates) {
                lines.add("• " + title + " : " + (dateStr.isBlank() ? "date à confirmer" : dateStr)
                        + (city.isBlank() ? "" : " · " + city) + link);
            } else {
                String minPrice = extractMinPrice(ev.path("ticketTiers"));
                lines.add("• " + title
                        + (dateStr.isBlank() ? "" : " · " + dateStr)
                        + (city.isBlank() ? "" : " · " + city)
                        + (minPrice.isBlank() ? "" : " · dès " + minPrice)
                        + link);
            }
        }

        if (askDates) {
            lines.add("\nConsultez aussi le planning mensuel sur /agenda ou le catalogue sur /evenements.");
        } else {
            lines.add("\nTout voir : /evenements · Calendrier : /agenda");
        }
        return String.join("\n", lines);
    }

    private String describeEventForContext(JsonNode ev) {
        String title = ev.path("title").asText("");
        long id = ev.path("id").asLong(0);
        String date = formatIsoDate(ev.path("startDateTime").asText(""));
        String venue = ev.path("venue").path("name").asText("") + ", " + ev.path("venue").path("city").asText("");
        String tiers = summarizeTiers(ev.path("ticketTiers"));
        return "- [ID " + id + "] " + title + " | Date: " + date + " | Lieu: " + venue
                + " | Tarifs: " + (tiers.isBlank() ? "non précisés" : tiers)
                + " | Lien: /events/" + id;
    }

    private String summarizeTiers(JsonNode tiers) {
        if (!tiers.isArray() || tiers.isEmpty()) return "";
        List<String> parts = new ArrayList<>();
        for (JsonNode t : tiers) {
            String name = t.path("name").asText("Tarif");
            double price = t.path("price").asDouble(0);
            int qty = t.path("quantity").asInt(0);
            parts.add(name + " " + String.format(Locale.FRANCE, "%.0f €", price) + " (" + qty + " pl.)");
        }
        return String.join(", ", parts);
    }

    private String extractMinPrice(JsonNode tiers) {
        if (!tiers.isArray() || tiers.isEmpty()) return "";
        double min = Double.MAX_VALUE;
        for (JsonNode t : tiers) {
            double p = t.path("price").asDouble(Double.MAX_VALUE);
            if (p < min) min = p;
        }
        return min == Double.MAX_VALUE ? "" : String.format(Locale.FRANCE, "%.0f €", min);
    }

    private KbChunk findBestKbChunk(String normalized) {
        KbChunk best = null;
        int bestScore = 0;
        for (KbChunk chunk : KB_CHUNKS) {
            int score = 0;
            for (String kw : chunk.keywords()) {
                if (normalized.contains(kw)) score++;
            }
            if (score > bestScore) {
                bestScore = score;
                best = chunk;
            }
        }
        return bestScore >= 1 ? best : null;
    }

    private boolean mentionsCatalogIntent(String normalized) {
        return containsAny(normalized, "evenement", "event", "concert", "date", "dates", "prix", "tarif",
                "ou", "ville", "rabat", "casablanca", "marrakech", "jazz", "futsal", "programme", "catalogue");
    }

    private boolean isBookingIntent(String normalized) {
        return containsAny(normalized, "mes reservation", "ma reservation", "statut de ma",
                "my booking", "mes commande", "mes achat");
    }

    private boolean isGreetingOnly(String normalized) {
        return List.of("bonjour", "salut", "hello", "bonsoir", "hey", "aide", "help").contains(normalized.trim());
    }

    private boolean isStructuredCatalogQuery(String normalized) {
        return containsAny(normalized, "date", "dates", "horaire", "horaires", "agenda", "planning", "calendrier",
                "liste", "tous les evenements", "tarif", "tarifs", "prix");
    }

    private List<String> extractQueryTerms(String normalized) {
        Set<String> terms = new LinkedHashSet<>();
        for (String token : normalized.split("\\s+")) {
            if (token.length() >= 3 && !STOP_WORDS.contains(token)) {
                terms.add(token);
            }
        }
        return new ArrayList<>(terms);
    }

    private boolean hasFuzzyMatch(String haystack, String term) {
        for (String word : haystack.split("\\s+")) {
            if (Math.abs(word.length() - term.length()) <= 1 && word.length() >= 4) {
                int mismatches = 0;
                int minLen = Math.min(word.length(), term.length());
                for (int i = 0; i < minLen; i++) {
                    if (word.charAt(i) != term.charAt(i)) mismatches++;
                    if (mismatches > 1) break;
                }
                if (mismatches <= 1) return true;
            }
        }
        return false;
    }

    private static boolean containsAny(String text, String... needles) {
        for (String n : needles) {
            if (text.contains(n)) return true;
        }
        return false;
    }

    private static String normalize(String input) {
        if (input == null) return "";
        String decomposed = Normalizer.normalize(input, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private Mono<JsonNode> readResult(String payload) {
        return Mono.fromCallable(() -> {
            JsonNode result = mapper.readTree(payload).path("result").path("structuredContent");
            if (result.isTextual()) {
                result = mapper.readTree(result.asText());
            }
            if (!result.path("content").isArray()) {
                throw new IllegalStateException("Réponse métier invalide");
            }
            return result.path("content");
        });
    }

    private String formatBookings(JsonNode bookings, String normalized) {
        List<String> lines = new ArrayList<>();
        for (JsonNode booking : bookings) {
            String ref = booking.path("bookingReference").asText("Réservation");
            String status = translateBookingStatus(booking.path("status").asText(""));
            String amount = booking.hasNonNull("totalAmount")
                    ? " · " + booking.path("totalAmount").asText() + " " + booking.path("currency").asText("EUR")
                    : "";
            lines.add("• " + ref + " — " + status + amount);
        }
        return lines.isEmpty()
                ? "Vous n’avez aucune réservation pour le moment. Découvrez le catalogue sur /evenements."
                : "Vos réservations récentes :\n" + String.join("\n", lines)
                        + "\n\nDétails : /reservations · Billets : /billets";
    }

    private static String translateBookingStatus(String status) {
        return switch (status) {
            case "CONFIRMED" -> "Confirmée";
            case "PENDING", "PENDING_PAYMENT" -> "En attente de paiement";
            case "CANCELLED" -> "Annulée";
            case "EXPIRED" -> "Expirée";
            case "PAYMENT_FAILED" -> "Paiement échoué";
            default -> status;
        };
    }

    private static String formatIsoDate(String raw) {
        if (raw == null || raw.isBlank()) return "";
        try {
            return EVENT_DATE.format(Instant.parse(raw));
        } catch (Exception ignored) {
            return raw.length() >= 10 ? raw.substring(0, 10) : raw;
        }
    }

    private record RagResult(String context, String groundedFallback) {}

    public Mono<Conversation> startNewConversation(String userId) {
        return Mono.fromSupplier(() -> conversationService.createConversation(userId));
    }

    public Mono<Conversation> getConversationHistory(String userId, String conversationId) {
        return Mono.fromSupplier(() -> conversationService.getConversation(conversationId))
                .filter(conversation -> conversation.getUserId().equals(userId))
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }

    public Mono<Void> resetConversation(String userId, String conversationId) {
        return getConversationHistory(userId, conversationId).doOnNext(Conversation::reset).then();
    }
}
