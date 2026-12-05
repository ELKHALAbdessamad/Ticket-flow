# Event Service

## Description

Event Service est le microservice responsable de la gestion du catalogue d'événements de TicketFlow. Il gère les événements, les lieux (venues), les catégories et les offres de billets (ticket tiers).

## Responsabilités

- **Gestion des événements** : CRUD complet, recherche, filtrage, pagination
- **Workflow de publication** : DRAFT → PUBLISHED → CLOSED/CANCELLED
- **Gestion des lieux** : CRUD des salles et espaces d'événements
- **Gestion des catégories** : Classification des événements
- **Gestion des offres de billets** : Définition des types de billets et tarifs par événement

## Architecture

### Entités principales

```
Event
├── id: Long
├── title: String
├── description: String
├── startDateTime: Instant
├── endDateTime: Instant
├── imageUrl: String
├── status: EventStatus (DRAFT, PUBLISHED, CLOSED, CANCELLED)
├── venue: Venue
├── category: Category
├── ticketTiers: List<TicketTier>
├── capacity: int
├── createdAt: Instant
└── updatedAt: Instant

Venue
├── id: Long
├── name: String
├── address: String
├── city: String
├── country: String
├── description: String
└── capacity: int

Category
├── id: Long
├── name: String
└── description: String

TicketTier
├── id: Long
├── event: Event
├── name: String
├── description: String
├── price: BigDecimal
├── quantity: int
├── salesStartDate: Instant
└── salesEndDate: Instant
```

## API REST

### Endpoints publics

```
GET    /api/v1/events                 # Recherche d'événements publiés (avec filtres)
GET    /api/v1/events/{id}            # Détail d'un événement publié
```

### Endpoints de gestion (organisateurs)

```
POST   /api/v1/events                 # Créer un événement (DRAFT)
PUT    /api/v1/events/{id}            # Modifier un événement (DRAFT uniquement)
DELETE /api/v1/events/{id}            # Supprimer un événement (DRAFT uniquement)
GET    /api/v1/management/events/{id} # Consulter n'importe quel événement

PATCH  /api/v1/events/{id}/publish    # Publier un événement (DRAFT → PUBLISHED)
PATCH  /api/v1/events/{id}/close      # Clôturer un événement (PUBLISHED → CLOSED)
PATCH  /api/v1/events/{id}/cancel     # Annuler un événement
```

### Endpoints internes (inter-services)

```
GET    /api/v1/internal/events/{id}   # Utilisé par les autres microservices
```

### Lieux et catégories

```
GET    /api/v1/venues                 # Liste des lieux
POST   /api/v1/venues                 # Créer un lieu
GET    /api/v1/venues/{id}            # Détail d'un lieu
PUT    /api/v1/venues/{id}            # Modifier un lieu

GET    /api/v1/categories             # Liste des catégories
POST   /api/v1/categories             # Créer une catégorie
GET    /api/v1/categories/{id}        # Détail d'une catégorie
PUT    /api/v1/categories/{id}        # Modifier une catégorie
```

### Offres de billets

```
GET    /api/v1/events/{eventId}/ticket-tiers      # Liste des offres d'un événement
POST   /api/v1/events/{eventId}/ticket-tiers      # Créer une offre
PUT    /api/v1/ticket-tiers/{id}                  # Modifier une offre
DELETE /api/v1/ticket-tiers/{id}                  # Supprimer une offre
```

## Filtres de recherche

Le endpoint `GET /api/v1/events` accepte les paramètres suivants :

- `keyword` : Recherche dans le titre et la description
- `categoryId` : Filtrer par catégorie
- `city` : Filtrer par ville du lieu
- `venue` : Filtrer par nom de lieu
- `dateFrom` : Événements se terminant après cette date
- `dateTo` : Événements commençant avant cette date
- `minPrice` : Prix minimum des billets
- `maxPrice` : Prix maximum des billets
- `page` : Numéro de page (défaut: 0)
- `size` : Taille de page (défaut: 20, max: 100)
- `sort` : Champ de tri (`title`, `startDateTime`, `createdAt`, `updatedAt`)
- `direction` : Direction du tri (`asc` ou `desc`)

## Règles métier

### Création d'événement

- Un événement est créé en statut `DRAFT`
- La date de début doit être avant la date de fin
- La capacité de l'événement ne peut pas dépasser la capacité du lieu
- Un lieu et une catégorie valides doivent être associés

### Modification d'événement

- Seuls les événements en statut `DRAFT` peuvent être modifiés
- La capacité ne peut pas être inférieure à la somme des quantités des offres de billets

### Publication d'événement

Un événement ne peut être publié que si :
- Il est en statut `DRAFT`
- La date de début est dans le futur
- Au moins une offre de billets existe
- Toutes les offres de billets sont valides (prix ≥ 0, quantité > 0, dates cohérentes)
- La somme des quantités des offres ne dépasse pas la capacité de l'événement

### Workflow des statuts

```
DRAFT ──────publish()──────> PUBLISHED ──────close()──────> CLOSED
  │                              │
  └────────cancel()──────────────┴──────cancel()──────────> CANCELLED
```

## Configuration

### Variables d'environnement

```bash
# Base de données
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ticketflow_event
DB_USERNAME=postgres
DB_PASSWORD=postgres

# Serveur
SERVER_PORT=8082  # ou 0 pour port aléatoire avec Eureka

# Eureka (optionnel)
EUREKA_ENABLED=true
EUREKA_URI=http://localhost:8761/eureka/

# Config Server (optionnel)
CONFIG_SERVER_URI=http://localhost:8888
```

## Lancement

### Avec Docker Compose

```bash
# Depuis la racine du projet
docker-compose up -d postgres
```

### En local

```bash
# Démarrer PostgreSQL
docker run -d \
  --name ticketflow-event-db \
  -e POSTGRES_DB=ticketflow_event \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  postgres:15

# Compiler et lancer le service
cd services/event-service
./mvnw spring-boot:run
```

## Tests

```bash
# Tous les tests
./mvnw test

# Tests d'intégration uniquement
./mvnw test -Dtest=*IntegrationTest

# Tests unitaires uniquement
./mvnw test -Dtest=*Test,!*IntegrationTest
```

## Documentation API

Une fois le service démarré, la documentation Swagger est disponible à :

- **Swagger UI** : http://localhost:8082/swagger-ui.html
- **OpenAPI JSON** : http://localhost:8082/api-docs

## Base de données

### Migrations Flyway

Les migrations sont automatiquement appliquées au démarrage dans :
```
src/main/resources/db/migration/
└── V1__initial_schema.sql
```

### Données de test

Le script V1 insère des données de référence :
- 8 catégories (Concert, Sports, Theater, etc.)
- 6 lieux à Paris (AccorHotels Arena, Stade de France, etc.)

## Dépendances principales

- **Spring Boot 3.x** : Framework
- **Spring Data JPA** : Accès aux données
- **PostgreSQL** : Base de données
- **Flyway** : Migrations de schéma
- **Lombok** : Réduction du boilerplate
- **MapStruct** : Mapping entités ↔ DTOs
- **SpringDoc OpenAPI** : Documentation Swagger
- **Spring Cloud Eureka Client** : Service discovery
- **Spring Cloud Config Client** : Configuration centralisée

## Structure du code

```
src/main/java/com/ticketflow/eventservice/
├── EventServiceApplication.java
├── config/
│   └── OpenApiConfig.java
├── controller/
│   ├── EventController.java
│   ├── VenueController.java
│   ├── CategoryController.java
│   └── TicketTierController.java
├── service/
│   ├── EventService.java
│   ├── VenueService.java
│   ├── CategoryService.java
│   └── TicketTierService.java
├── repository/
│   ├── EventRepo.java
│   ├── VenueRepo.java
│   ├── CategoryRepo.java
│   └── TicketTierRepo.java
├── entity/
│   ├── Event.java
│   ├── Venue.java
│   ├── Category.java
│   ├── TicketTier.java
│   └── EventStatus.java
├── dto/
│   ├── request/
│   │   ├── EventRequest.java
│   │   ├── VenueRequest.java
│   │   ├── CategoryRequest.java
│   │   └── TicketTierRequest.java
│   └── response/
│       ├── EventResponse.java
│       ├── VenueResponse.java
│       ├── CategoryResponse.java
│       ├── TicketTierResponse.java
│       └── PageResponse.java
├── mapper/
│   └── EventMapper.java
└── exception/
    ├── BusinessException.java
    ├── ResourceNotFoundException.java
    ├── ErrorResponse.java
    └── ApiExceptionHandler.java
```

## Prochaines étapes

- [ ] Intégration avec Booking Service (vérification de disponibilité)
- [ ] Ajout de la recherche full-text (PostgreSQL FTS)
- [ ] Upload d'images d'événements (S3 ou stockage local)
- [ ] Statistiques de vente par événement
- [ ] Notifications d'événements aux clients intéressés
- [ ] Gestion des événements récurrents
- [ ] Support multi-langue pour les descriptions

## Auteur

**AHAIDOUS Khadija**
[GitHub](https://github.com/kahaidous) · [LinkedIn](https://www.linkedin.com/in/khadijaahaidous)

## Étape MySQL Docker

Depuis la racine du dépôt, copier `.env.example` vers `.env` (`cp .env.example .env`
avec macOS, `Copy-Item .env.example .env` avec PowerShell). Renseigner les deux mots
de passe dans `.env`, puis lancer les mêmes commandes sur les deux systèmes.

```sh
docker compose up -d --build --wait
docker compose ps
docker compose logs event-service
```

Event écoute sur `http://localhost:8082`, Swagger sur `/swagger-ui.html`.
MySQL 8.4 écoute sur `localhost:3307` et sur `mysql:3306` entre conteneurs.
Le volume `mysql-data` conserve les données. `docker compose down` arrête les services.
Les images sélectionnent automatiquement ARM64 ou AMD64 selon la machine.
Cette première étape crée la base logique `ticketflow_event`.

Le profil par défaut est `mysql`. Le profil historique `postgresql` est conservé pour
permettre de consulter les anciennes installations.
Le profil `mysql` utilise `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`.
Ses scripts sont dans `db/mysql`, les scripts PostgreSQL existants dans `db/migration`.
Les dates MySQL utilisent une précision de six décimales et une connexion UTC.

Tests habituels sous Java 21 avec `./mvnw -pl services/event-service -am verify`
(macOS) ou `.\mvnw.cmd -pl services/event-service -am verify` (Windows).
Pour exécuter aussi `EventMySqlTest`, définir `TICKETFLOW_MYSQL_TEST=true` et les
variables `DB_*` vers une base MySQL de test dédiée avant la même commande.
Ces tests créent des données de test. Sans cette variable, ils sont signalés comme ignorés.

Avant toute migration de données réelles, identifier la source PostgreSQL et réaliser
une sauvegarde `pg_dump`. Le transfert doit conserver les identifiants et comparer
les lignes, relations, montants et dates après import. Les données préchargées dans
une nouvelle base doivent être conciliées avec les identifiants source avant import.
La bascule vers MySQL attend cette validation. Aucun transfert de données existantes
n'est effectué par Docker Compose.
