# TicketFlow

**A hands-on reference project for learning Spring Cloud and microservices, built around a real-world ticket booking platform.**

TicketFlow is an open-source educational project that takes you from
"what is a microservice?" to building resilient, event-driven, observable
distributed systems with the Spring ecosystem.

Instead of yet another e-commerce demo, it tackles problems that naturally
require distributed-systems patterns: limited seat inventory, concurrent
bookings, unreliable payment providers, and asynchronous notifications.

## What you will learn

- **Service discovery & routing**: Eureka and Spring Cloud Gateway
- **Centralized configuration**: Spring Cloud Config with dynamic refresh
- **Inter-service communication**: declarative REST clients with OpenFeign
- **Resilience**: circuit breaker, retry, timeout, bulkhead and fallbacks (Resilience4J)
- **Event-driven architecture**: asynchronous messaging with Apache Kafka
- **Distributed transactions**: Saga pattern, Outbox pattern, idempotency
- **Containerization**: Docker and Docker Compose
- **AI integration** *(later)*: natural-language search and RAG assistant with Spring AI

## Architecture

| Module | Role | Key technology | Status |
|---|---|---|---|
| `customer-service` | Customer profiles (CRUD) | Spring Web, JPA | Done |
| `api-gateway` | Single entry point, routing, rate limiting | Spring Cloud Gateway | Planned |
| `discovery-server` | Service registry | Eureka | Planned |
| `event-service` | Events, venues, categories and ticket catalogue | Spring Web, JPA | Done |
| `config-server` | Centralized configuration | Spring Cloud Config | Planned |
| `booking-service` | Reservations, payment lifecycle and per-tier inventory | OpenFeign, Resilience4J | Done |
| `payment-service` | Payment lifecycle, simulator and Booking Service callbacks | OpenFeign, Spring Data JPA | Done |
| `notification-service` | Confirmation emails/SMS | Kafka consumer | Planned |
| `ai-assistant-service` | Natural-language search, recommendations | Spring AI | Later |

## Roadmap

Each step has a Git tag and a lesson in `docs/lessons/`.

| Tag | Content |
|---|---|
| `step-00-setup` | Parent POM, repo structure, CI |
| `step-01-customer-service` | First business service |
| `step-02-gateway-static` | Gateway with static routes |
| `step-03-discovery` | Eureka + load-balanced routing |
| `step-04-event-service` | Second business service |
| `step-05-config` | Config Server |
| `step-06-booking-feign` | booking-service + OpenFeign |
| `step-07-resilience` | payment-service + Resilience4J |
| `step-08-kafka` | Events + notification-service |
| `step-09-saga` | Saga, Outbox, idempotency |
| `step-10-security` | Keycloak (customer-service integration) |
| `step-11-observability` | Tracing and metrics |
| `step-12-ai` | Spring AI |

To follow a lesson, check out its tag: `git checkout step-01-customer-service`.

## Tech stack

Java 21 · Spring Boot 4 · Spring Cloud 2025.1 · Resilience4J · Apache Kafka ·
PostgreSQL · Docker / Docker Compose · Spring AI (later)

## Repository structure

    ticketflow/
    ├── docs/            # lessons, ADRs, templates
    ├── infra/           # docker-compose and infrastructure config
    ├── config-repo/     # configuration served by the config server
    └── services/        # one folder per microservice, each with its own README

Every module is independently runnable and testable, and documents itself in
its own `README.md`.

## Getting started

Prerequisites: JDK 21, Maven (or the included wrapper), Docker.

    git clone https://github.com/<your-user>/ticketflow.git
    cd ticketflow
    mvn clean verify

## Who is this for?

Java developers who know Spring Boot basics and want to move into
microservices, and anyone preparing for backend or architecture interviews.

<!--
## Contributing

Contributions, issues and exercises are welcome. A `CONTRIBUTING.md` will be
added soon.
-->

## License

To be defined (MIT recommended for an educational project).

## Author

**AHAIDOUS Khadija**   | [GitHub](https://github.com/kahaidous>) · [LinkedIn](https://www.linkedin.com/in/khadijaahaidous)# Ticket-flow

## Émission des billets après confirmation

`docker compose up -d --build --wait ticket-service booking-service customer-service event-service`
démarre le parcours Ticket avec MySQL et Kafka. Booking publie les transitions
depuis son outbox MySQL vers `ticketflow.booking.v1`, avec l'identifiant de la
réservation comme clé Kafka. Ticket relit la réservation et le profil client,
puis émet un billet par place confirmée. Le marqueur de traitement et les billets
sont enregistrés dans la même transaction MySQL.

Le POST existant de Ticket utilise également les données de la réservation
confirmée. Il préserve la forme de la réponse et renvoie les billets déjà émis
si la réservation a été traitée.

Notification écoute les événements Booking, Payment et Ticket, conserve les
envois et rappels dans MySQL et relit les préférences avant chaque envoi.
Mailpit reçoit les emails de développement sur le réseau Compose. Son interface
locale écoute par défaut sur le port 8025.

Les événements Kafka peuvent être rejoués. Notification déduplique les tâches
par réservation et type. SMTP ne fournit pas de transaction distribuée avec
MySQL. Une coupure après acceptation du message et avant le commit peut donc
entraîner un renvoi.

## Annulation d'une réservation confirmée

`PATCH /api/v1/bookings/{id}/cancel` répond 202 lorsque la demande est enregistrée.
Ticket invalide les billets inutilisés uniquement si aucun billet n'a été validé.
Un nouveau PATCH après refus répond 409. Après acceptation, la réservation passe
à `CANCELLED`, le stock vendu est libéré, puis Payment enregistre le remboursement
simulé et Notification envoie la confirmation d'annulation. Un rejeu après
acceptation renvoie la réservation annulée.

La reprise SMTP réutilise le même en-tête `Message-ID` pour une tâche et attend
une minute par défaut entre les tentatives. Certains destinataires dédupliquent
cet identifiant. Une acceptation SMTP suivie d'une coupure avant le commit
MySQL peut toujours entraîner un renvoi.

Pour lancer la pile sur Mac ou Windows, utiliser Docker Desktop en mode
conteneurs Linux. Copier `.env.example` en `.env` avec `cp` sous macOS ou
`Copy-Item .env.example .env` sous PowerShell, puis définir les identifiants.
Construire en série sur les machines disposant de peu de mémoire.

```text
docker compose --parallel 1 build
docker compose up -d --no-build --wait
docker compose ps
```

Sur un Mac avec 8 Gio de RAM et environ 4 Gio alloués à Docker Desktop,
le profil Compose utilise un tas maximal de 160 Mio par JVM applicative et
256 Mio pour Kafka. MySQL utilise un tampon InnoDB de 128 Mio et accepte
jusqu'à 80 connexions. Le profil local désactive Performance Schema pour
réduire l'empreinte mémoire. Exécuter les suites Testcontainers de façon
séquentielle avant le démarrage de la pile. Les images déjà construites
peuvent être réutilisées avec `docker compose up -d --no-build --wait`.
Les volumes MySQL et Kafka sont conservés par cette commande.

La procédure Windows est documentée. L'exécution sous Windows reste à vérifier.

La validation Compose sur Apple Silicon a exécuté le parcours via Gateway avec
une réservation de deux places. Elle a vérifié le remboursement simulé et la
remise en stock dans MySQL, l'invalidation des billets et le refus d'annuler
une réservation dont un billet a été utilisé. Le rejeu du même événement
`BookingCancelled` a laissé la version du paiement et le nombre de tâches
d'annulation inchangés. Le test SMTP a arrêté puis redémarré Mailpit. Une
tentative en échec est restée en attente en MySQL et l'email est arrivé à
l'échéance normale de reprise avec le `Message-ID` prévu.

Payment et Notification ont ensuite redémarré avec leurs états persistés.
Les douze conteneurs permanents étaient sains après ce redémarrage. La mesure
de la pile complète avant le test de panne SMTP était d'environ 2,66 Gio sur
les 3,825 Gio disponibles dans Docker Desktop. Maven `verify` et les suites
MySQL séparées couvrent ensemble les 77 tests distincts.

## Branche de finalisation

Pour le démarrage avec le manifeste Compose complet, consulter [FINAL_REPORT.md](FINAL_REPORT.md).
