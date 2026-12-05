# Rapport des tests des microservices TicketFlow

Date : 5 décembre 2026

Ce rapport recense les tests réellement présents dans le dépôt. Il distingue
les tests unitaires, les tests de contrôleur, les tests d'intégration, les tests
de contrat, les tests MySQL et les tests Testcontainers.

## Résumé

| Module | Fichiers de test | Types principaux |
|---|---:|---|
| Config Server | 1 | Démarrage Spring Boot, profil native |
| Discovery/Eureka | 1 | Démarrage Spring Boot |
| Gateway | 1 | Démarrage WebFlux et configuration |
| Event Service | 5 | Unitaire, contrôleur, règles métier, MySQL |
| Booking Service | 3 | API, cycle de vie, contrat Feign, MySQL |
| Customer Service | 4 | Service, contrôleur, préférences, MySQL |
| Payment Service | 2 | Unitaire et intégration Testcontainers |
| Ticket Service | 3 | Service, listener Kafka, QR code |
| Notification Service | 1 | Inbox et déduplication |
| Frontend Angular | 2 | Composant et service HTTP |

## Config Server

Test :

services/Config-service/src/test/java/com/ticketflow/configservice/ConfigServiceApplicationTests.java

Type : test de démarrage du contexte avec le profil native. Il vérifie que
Config Server peut démarrer sans dépôt Git distant et que ses beans sont créés.

Commande :

    ./mvnw -pl services/Config-service test

## Discovery Server / Eureka

Test :

services/Discovery-service/src/test/java/com/ticketflow/discoveryservice/DiscoveryServiceApplicationTests.java

Type : test de démarrage du serveur Eureka et de son contexte Spring.

Limite : ce test ne simule pas encore l'inscription complète de tous les
microservices dans un Eureka réellement démarré.

Commande :

    ./mvnw -pl services/Discovery-service test

## API Gateway

Test :

services/gateway-api/src/test/java/org/example/gateway/GatewayApiApplicationTests.java

Type : test de démarrage du contexte WebFlux.

Configuration :

services/gateway-api/src/test/resources/gateway-test.properties

La sécurité implémentée dans SecurityConfig vérifie les JWT Keycloak, rend le
catalogue GET public, protège bookings, paiements, tickets et clients, et
réserve management aux rôles ORGANIZER et ADMIN.

Limite : un test avec un vrai jeton Keycloak et tous les services en arrière-plan
reste à réaliser.

Commande :

    ./mvnw -pl services/gateway-api test

## Event Service

Responsabilité : événements, salles, catégories, tarifs, recherche, pagination
et transitions DRAFT, PUBLISHED, CLOSED et CANCELLED.

Tests :

services/event-service/src/test/java/com/ticketflow/eventservice/EventServiceApplicationTests.java
services/event-service/src/test/java/com/ticketflow/eventservice/controllers/EventControllerTest.java
services/event-service/src/test/java/com/ticketflow/eventservice/controllers/EventMySqlTest.java
services/event-service/src/test/java/com/ticketflow/eventservice/entities/EventTest.java
services/event-service/src/test/java/com/ticketflow/eventservice/service/EventServiceTest.java

EventServiceApplicationTests : démarrage Spring Boot avec profil test.

EventControllerTest : réponses HTTP, validation des requêtes, création,
lecture et erreurs de contrôleur.

EventTest : règles internes de l'entité Event et transitions d'état.

EventServiceTest : création, dates, capacité, lieu, catégorie, publication,
clôture, annulation et règles de modification.

EventMySqlTest : intégration avec la structure MySQL et Flyway. Ce test vérifie
que les scénarios fonctionnent avec la base réelle.

Commande standard :

    ./mvnw -pl services/event-service test

Commande MySQL :

    TICKETFLOW_MYSQL_TEST=true ./mvnw -pl services/event-service -Dtest=EventMySqlTest test

## Booking Service

Responsabilité : réservations, stock, idempotence, expiration, confirmation,
annulation et publication des événements vers Kafka.

Tests :

services/booking-service/src/test/java/com/ticketflow/bookingservice/BookingApiTest.java
services/booking-service/src/test/java/com/ticketflow/bookingservice/BookingMySqlTest.java
services/booking-service/src/test/java/com/ticketflow/bookingservice/EventClientContractTest.java

BookingApiTest : création de réservation, stock insuffisant, idempotence,
confirmation, échec de paiement, annulation, expiration et concurrence.

BookingMySqlTest : mêmes scénarios avec MySQL réel, migrations Flyway, verrous
de lignes et compteurs reserved, sold.

EventClientContractTest : contrat REST interne utilisé par OpenFeign :

    GET /api/v1/internal/events/{eventId}
    GET /api/v1/internal/events/{eventId}/ticket-tiers/{tierId}

EventCatalogService utilise Retry et CircuitBreaker pour les lectures du
catalogue. Ces mécanismes ne répètent pas une création de réservation.

Commandes :

    ./mvnw -pl services/booking-service test
    TICKETFLOW_MYSQL_TEST=true ./mvnw -pl services/booking-service -Dtest=BookingMySqlTest test

## Customer Service

Responsabilité : profils, recherche par email, préférences, activation,
désactivation, historique, statistiques et suppression logique.

Tests :

services/customer-service/src/test/java/com/ticketflow/customerservice/CustomerServiceApplicationTests.java
services/customer-service/src/test/java/com/ticketflow/customerservice/controllers/CustomerControllerTest.java
services/customer-service/src/test/java/com/ticketflow/customerservice/controllers/CustomerMySqlTest.java
services/customer-service/src/test/java/com/ticketflow/customerservice/service/CustomerServiceTest.java

CustomerServiceApplicationTests : démarrage du contexte.

CustomerControllerTest : endpoints CRUD, recherche par email, doublons,
préférences, activation, désactivation et erreurs 404.

CustomerServiceTest : normalisation des emails, unicité, modification,
suppression logique et préférences.

CustomerMySqlTest : mêmes scénarios avec tables et migrations MySQL réelles.

La création depuis Keycloak est réalisée par le frontend : il lit l'email du
token, appelle by-email, puis crée un Customer si aucune correspondance n'existe.

Commandes :

    ./mvnw -pl services/customer-service test
    TICKETFLOW_MYSQL_TEST=true ./mvnw -pl services/customer-service -Dtest=CustomerMySqlTest test

## Payment Service

Responsabilité : création, idempotence, tentatives, paiement simulé, callbacks,
remboursements et webhooks.

Tests :

services/payment-service/src/test/java/com/ticketflow/paymentservice/service/PaymentServiceTest.java
services/payment-service/src/test/java/com/ticketflow/paymentservice/PaymentServiceIntegrationTest.java

PaymentServiceTest : montant, client, devise, idempotence, succès, échec,
tentatives maximales et refus d'un paiement après expiration de Booking.

PaymentServiceIntegrationTest : intégration avec MySQL temporaire démarré par
Testcontainers avec l'image mysql:8.4.

Webhook :

    POST /api/v1/webhooks/payments

Le webhook met à jour un paiement et évite de retraiter un paiement terminé.
La vérification cryptographique de X-Gateway-Signature reste à finaliser pour
un vrai fournisseur bancaire.

Commande :

    ./mvnw -pl services/payment-service test

## Ticket Service

Responsabilité : génération des billets, QR codes, validation, consultation
et invalidation après annulation.

Tests :

services/ticket-service/src/test/java/com/ticketflow/ticketservice/service/BookingTicketListenerTest.java
services/ticket-service/src/test/java/com/ticketflow/ticketservice/service/QRCodeServiceTest.java
services/ticket-service/src/test/java/com/ticketflow/ticketservice/service/TicketServiceTest.java

BookingTicketListenerTest : réaction à un événement Booking confirmé.

QRCodeServiceTest : génération et lecture des QR codes avec ZXing.

TicketServiceTest : création, recherche, validation et refus d'un billet déjà
validé.

Commande :

    ./mvnw -pl services/ticket-service test

## Notification Service

Responsabilité : consommation Kafka, Inbox, déduplication, préférences client,
envoi SMTP/Mailpit et reprise après erreur.

Test :

services/notification-service/src/test/java/com/ticketflow/notification/NotificationInboxTest.java

Type : test de traitement d'Inbox. Il vérifie la création d'une tâche, la
déduplication et le traitement idempotent d'un événement répété.

Commande :

    ./mvnw -pl services/notification-service test

## Frontend Angular

Tests :

ticketflow-frontend/src/app/app.component.spec.ts
ticketflow-frontend/src/app/services/checkout.service.spec.ts

Technologie : Jasmine, Karma, ChromeHeadless et HttpTestingController.

app.component.spec.ts : composant principal et structure générale de l'app.

checkout.service.spec.ts : recherche ou création Customer, création Booking,
création Payment et traitement Payment dans le bon ordre.

Commandes :

    cd ticketflow-frontend
    npm test -- --watch=false
    npm test -- --watch=false --code-coverage
    npm run build

Le rapport de couverture est généré dans :

    ticketflow-frontend/coverage/

## Rapports générés

Maven :

    services/<service>/target/surefire-reports/*.txt
    services/<service>/target/surefire-reports/TEST-*.xml

Angular :

    ticketflow-frontend/coverage/

Les fichiers txt sont lisibles directement. Les XML sont destinés aux outils
CI et aux rapports automatisés.

## Tests d'intégration encore à faire

Les tests suivants nécessitent Docker, Keycloak, Kafka, MySQL, Gateway et
Angular actifs :

- connexion et inscription Keycloak ;
- rôles CUSTOMER, ORGANIZER et ADMIN ;
- Google et Apple OAuth ;
- catalogue réel via Gateway ;
- réservation et paiement depuis Angular ;
- génération et affichage du billet ;
- notifications Mailpit ;
- parcours organisateur et administration ;
- responsive et navigation clavier.

Il n'existe pas encore de suite Playwright ou Cypress complète couvrant tout
le parcours Angular vers les microservices.

## Commandes globales

    ./mvnw test
    ./mvnw verify

Les tests MySQL et Testcontainers doivent utiliser une base ou des conteneurs
réservés aux tests, jamais une base contenant des données importantes.
