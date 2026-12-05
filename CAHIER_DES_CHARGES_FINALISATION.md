# TICKETFLOW — Cahier des Charges de Finalisation

**Version :** 1.0  
**Date :** Novembre 2024  
**Auteur :** AHAIDOUS Khadija  
**Statut :** Document de référence pour la finalisation du projet

---

## Table des matières

1. [Vision et objectif principal](#1-vision-et-objectif-principal)
2. [État actuel du projet](#2-état-actuel-du-projet)
3. [Microservices à finaliser](#3-microservices-à-finaliser)
4. [Microservices à développer](#4-microservices-à-développer)
5. [Architecture technique cible](#5-architecture-technique-cible)
6. [Communication inter-services](#6-communication-inter-services)
7. [Infrastructure et services transverses](#7-infrastructure-et-services-transverses)
8. [Sécurité et authentification](#8-sécurité-et-authentification)
9. [Frontend Angular](#9-frontend-angular)
10. [Stratégie de tests](#10-stratégie-de-tests)
11. [Parcours utilisateur de référence](#11-parcours-utilisateur-de-référence)
12. [Plan de réalisation](#12-plan-de-réalisation)
13. [Livrables attendus](#13-livrables-attendus)

---

## 1. Vision et objectif principal

### 1.1 Objectif global

Finaliser le développement de **TicketFlow**, une plateforme de réservation de billets pour événements culturels et sportifs, construite selon une architecture microservices moderne et résiliente.

### 1.2 Périmètre du travail

Le travail de finalisation couvre :

- ✅ **Complétion des microservices existants** : Event Service, Booking Service, Customer Service
- 🚧 **Développement des microservices manquants** : Payment Service, Ticket Service, Notification Service
- 🔮 **Développement des services d'innovation** : AI Assistant Service, MCP Tool Server
- 🏗️ **Finalisation de l'infrastructure** : API Gateway, Eureka, Config Server
- 🔒 **Intégration de la sécurité** : Keycloak, OIDC/JWT, gestion des rôles
- 🎨 **Développement du frontend** : Application Angular complète
- 🔗 **Communication inter-services** : OpenFeign, Resilience4j, Kafka
- ✅ **Tests et validation** : Tests unitaires, intégration, API, end-to-end

### 1.3 Principes directeurs

- **Cohérence architecturale** : Tous les microservices doivent respecter la même structure
- **Autonomie des services** : Chaque service doit être développable, testable et déployable indépendamment
- **Résilience** : Le système doit gérer les pannes partielles et les indisponibilités temporaires
- **Évolutivité** : L'architecture doit permettre l'ajout de nouveaux services
- **Maintenabilité** : Le code doit être propre, documenté et testable

---

## 2. État actuel du projet

### 2.1 Microservices existants

| Service | État | Composants présents | Travail restant |
|---------|------|---------------------|-----------------|
| **Event Service** | 🟡 En cours | Entités, DTOs, quelques repositories | Finaliser services, controllers, règles métier, tests |
| **Booking Service** | 🟡 En cours | Entités de base, DTOs | Finaliser logique de réservation, gestion des expirations, tests de concurrence |
| **Customer Service** | 🟢 Fonctionnel | CRUD complet | Ajouter gestion des préférences, historique |
| **Config Service** | 🟢 Basique | Application de base | Configuration complète, refresh dynamique |
| **Discovery Service** | 🟢 Basique | Eureka configuré | Finaliser configuration, monitoring |
| **Gateway API** | 🟡 Basique | Routes statiques | Routing dynamique, rate limiting, filtres |

### 2.2 Microservices manquants

| Service | Priorité | Dépendances | Statut |
|---------|----------|-------------|--------|
| **Payment Service** | 🔴 Critique | Booking Service | ❌ À créer |
| **Ticket Service** | 🔴 Critique | Booking Service, Payment Service | ❌ À créer |
| **Notification Service** | 🟡 Haute | Kafka, tous les services | ❌ À créer |
| **AI Assistant Service** | 🟢 Innovation | Tous les services, Spring AI | ❌ À créer |
| **MCP Tool Server** | 🟢 Innovation | AI Assistant | ❌ À créer |

### 2.3 Infrastructure

| Composant | État | Description |
|-----------|------|-------------|
| PostgreSQL | 🟢 Prêt | Base de données pour chaque service |
| Flyway | 🟡 Partiel | Migrations à compléter pour chaque service |
| Docker Compose | 🟡 Basique | À enrichir avec tous les services |
| Keycloak | ❌ Absent | À intégrer |
| Kafka | ❌ Absent | À configurer |

---

## 3. Microservices à finaliser

### 3.1 Event Service

**Responsabilité :** Gestion du catalogue d'événements, des lieux, des catégories et des offres de billets.

#### 3.1.1 Entités à finaliser

```
Event
├── id: UUID
├── name: String
├── description: String
├── eventDate: LocalDateTime
├── category: Category
├── venue: Venue
├── status: EventStatus (DRAFT, PUBLISHED, CANCELLED, COMPLETED)
├── ticketTiers: List<TicketTier>
└── metadata (createdAt, updatedAt, createdBy)

Venue
├── id: UUID
├── name: String
├── address: String
├── city: String
├── capacity: Integer
└── facilities: List<String>

Category
├── id: UUID
├── name: String
└── description: String

TicketTier
├── id: UUID
├── event: Event
├── tierName: String (VIP, Standard, Balcon...)
├── price: BigDecimal
├── totalQuantity: Integer
├── description: String
└── benefits: List<String>
```

#### 3.1.2 Fonctionnalités à développer

**Gestion des événements**
- ✅ CRUD complet des événements
- ⚠️ Validation des règles métier (date future, capacité cohérente)
- ⚠️ Workflow de publication (DRAFT → PUBLISHED → COMPLETED)
- ⚠️ Annulation d'événements avec gestion de l'impact sur les réservations
- ⚠️ Recherche et filtrage (par date, catégorie, ville, nom)
- ⚠️ Pagination et tri

**Gestion des lieux**
- ✅ CRUD des lieux
- ⚠️ Validation de la capacité
- ⚠️ Recherche par ville

**Gestion des catégories**
- ✅ CRUD des catégories
- ⚠️ Hiérarchie optionnelle (catégorie parent/enfant)

**Gestion des offres de billets (TicketTier)**
- ⚠️ CRUD des offres par événement
- ⚠️ Validation : somme des quantités ≤ capacité du lieu
- ⚠️ Calcul du nombre de places disponibles (via appel à Booking Service)

#### 3.1.3 API REST à exposer

```
GET    /api/v1/events
GET    /api/v1/events/{id}
POST   /api/v1/events
PUT    /api/v1/events/{id}
DELETE /api/v1/events/{id}
PATCH  /api/v1/events/{id}/publish
PATCH  /api/v1/events/{id}/cancel
GET    /api/v1/events/search?query=...&category=...&city=...

GET    /api/v1/venues
POST   /api/v1/venues
GET    /api/v1/venues/{id}
PUT    /api/v1/venues/{id}

GET    /api/v1/categories
POST   /api/v1/categories
GET    /api/v1/categories/{id}

GET    /api/v1/events/{eventId}/ticket-tiers
POST   /api/v1/events/{eventId}/ticket-tiers
PUT    /api/v1/ticket-tiers/{id}
DELETE /api/v1/ticket-tiers/{id}
```

#### 3.1.4 Tests requis

- Tests unitaires des services
- Tests de validation des règles métier
- Tests d'intégration repository
- Tests API REST complets
- Tests de recherche et filtrage

---

### 3.2 Booking Service

**Responsabilité :** Gestion des réservations, des lignes de réservation, de la disponibilité des places et des expirations.

#### 3.2.1 Entités à finaliser

```
Booking
├── id: UUID
├── customerId: UUID (référence vers Customer Service)
├── eventId: UUID (référence vers Event Service)
├── bookingDate: LocalDateTime
├── expirationDate: LocalDateTime
├── status: BookingStatus (PENDING, CONFIRMED, EXPIRED, CANCELLED)
├── totalAmount: BigDecimal
├── paymentId: UUID (référence vers Payment Service)
└── bookingLines: List<BookingLine>

BookingLine
├── id: UUID
├── booking: Booking
├── ticketTierId: UUID
├── quantity: Integer
├── unitPrice: BigDecimal
└── subtotal: BigDecimal

Availability
├── id: UUID
├── eventId: UUID
├── ticketTierId: UUID
├── totalQuantity: Integer
├── reservedQuantity: Integer
└── availableQuantity: Integer (calculé)
```

#### 3.2.2 Fonctionnalités à développer

**Création de réservation**
- ⚠️ Vérification de la disponibilité en temps réel
- ⚠️ Création atomique de la réservation avec ses lignes
- ⚠️ Réduction de la disponibilité (gestion de concurrence)
- ⚠️ Calcul du montant total
- ⚠️ Définition d'une expiration (ex: 15 minutes)
- ⚠️ Transition vers état PENDING

**Gestion des états**
- ⚠️ Confirmation après paiement réussi (PENDING → CONFIRMED)
- ⚠️ Expiration automatique si non confirmée (PENDING → EXPIRED)
- ⚠️ Annulation manuelle (CONFIRMED → CANCELLED)
- ⚠️ Libération de la disponibilité lors d'expiration ou annulation

**Consultation**
- ⚠️ Récupération des réservations par client
- ⚠️ Récupération d'une réservation par ID
- ⚠️ Récupération des réservations par événement
- ⚠️ Statistiques de réservation

**Gestion de la disponibilité**
- ⚠️ Initialisation de la disponibilité pour un événement
- ⚠️ Mise à jour atomique lors des réservations
- ⚠️ Consultation de la disponibilité par tier
- ⚠️ Gestion de la concurrence (optimistic locking ou pessimistic locking)

#### 3.2.3 API REST à exposer

```
POST   /api/v1/bookings
GET    /api/v1/bookings/{id}
GET    /api/v1/bookings/customer/{customerId}
GET    /api/v1/bookings/event/{eventId}
PATCH  /api/v1/bookings/{id}/confirm
PATCH  /api/v1/bookings/{id}/cancel

GET    /api/v1/availability/event/{eventId}
GET    /api/v1/availability/tier/{tierId}
POST   /api/v1/availability/initialize
```

#### 3.2.4 Règles métier critiques

1. **Atomicité** : La création d'une réservation doit être transactionnelle
2. **Concurrence** : Deux clients ne peuvent pas réserver la même dernière place
3. **Expiration** : Les réservations non confirmées doivent expirer automatiquement
4. **Cohérence** : La somme des réservations ne peut pas dépasser la quantité totale

#### 3.2.5 Tests requis

- Tests unitaires des services
- Tests de concurrence (réservations simultanées)
- Tests d'expiration automatique
- Tests de cohérence de la disponibilité
- Tests d'intégration avec Event Service
- Tests de rollback en cas d'échec

---

### 3.3 Customer Service

**Responsabilité :** Gestion des comptes clients, profils, préférences et historique.

#### 3.3.1 Fonctionnalités à ajouter

Le CRUD de base est fonctionnel. Ajouter :

**Gestion des préférences**
- ⚠️ Préférences de notification (email, SMS)
- ⚠️ Catégories d'événements favorites
- ⚠️ Villes favorites
- ⚠️ Langue préférée

**Historique et statistiques**
- ⚠️ Consultation de l'historique des réservations (via appel à Booking Service)
- ⚠️ Statistiques du client (nombre d'événements assistés, montant dépensé)
- ⚠️ Fidélité (points, niveau)

**Gestion de compte**
- ⚠️ Activation/désactivation de compte
- ⚠️ Suppression logique (soft delete)
- ⚠️ Validation des données (email, téléphone)

#### 3.3.2 API REST à compléter

```
GET    /api/v1/customers/{id}/preferences
PUT    /api/v1/customers/{id}/preferences
GET    /api/v1/customers/{id}/bookings
GET    /api/v1/customers/{id}/statistics
PATCH  /api/v1/customers/{id}/activate
PATCH  /api/v1/customers/{id}/deactivate
```

#### 3.3.3 Tests requis

- Tests des nouvelles fonctionnalités
- Tests d'intégration avec Booking Service
- Tests de validation des données

---

## 4. Microservices à développer

### 4.1 Payment Service

**Responsabilité :** Gestion du cycle de vie des paiements, simulation de transactions, webhooks et callbacks vers Booking Service.

#### 4.1.1 Architecture

```
payment-service/
├── src/main/java/com/ticketflow/paymentservice/
│   ├── controller/
│   │   ├── PaymentController.java
│   │   └── WebhookController.java
│   ├── service/
│   │   ├── PaymentService.java
│   │   ├── PaymentProcessorService.java (simulation)
│   │   └── WebhookService.java
│   ├── repository/
│   │   ├── PaymentRepository.java
│   │   └── PaymentAttemptRepository.java
│   ├── entity/
│   │   ├── Payment.java
│   │   └── PaymentAttempt.java
│   ├── dto/
│   │   ├── PaymentRequest.java
│   │   ├── PaymentResponse.java
│   │   └── WebhookEvent.java
│   ├── client/
│   │   └── BookingServiceClient.java (Feign)
│   ├── config/
│   │   ├── FeignConfig.java
│   │   └── ResilienceConfig.java
│   └── exception/
│       ├── PaymentException.java
│       └── InsufficientFundsException.java
└── resources/
    ├── application.yml
    └── db/migration/
        └── V1__create_payment_tables.sql
```

#### 4.1.2 Entités

```java
Payment
├── id: UUID
├── bookingId: UUID
├── customerId: UUID
├── amount: BigDecimal
├── currency: String
├── status: PaymentStatus (PENDING, PROCESSING, SUCCESS, FAILED, REFUNDED)
├── paymentMethod: PaymentMethod (CREDIT_CARD, PAYPAL, BANK_TRANSFER)
├── transactionId: String
├── attempts: List<PaymentAttempt>
└── timestamps (createdAt, updatedAt, completedAt)

PaymentAttempt
├── id: UUID
├── payment: Payment
├── attemptNumber: Integer
├── status: PaymentStatus
├── errorMessage: String
└── attemptedAt: LocalDateTime
```

#### 4.1.3 Fonctionnalités

**Traitement des paiements**
- Création d'un paiement pour une réservation
- Simulation de traitement (aléatoire ou déterministe pour tests)
- Gestion des tentatives en cas d'échec
- Callback vers Booking Service pour confirmer ou annuler
- Génération d'un identifiant de transaction unique

**Webhooks**
- Réception de webhooks de simulation de paiement externe
- Validation de signature (sécurité)
- Mise à jour asynchrone du statut

**Remboursements**
- Remboursement partiel ou total
- Création d'un paiement négatif
- Callback vers Booking Service

**Consultation**
- Récupération d'un paiement par ID
- Récupération des paiements d'un client
- Récupération du paiement d'une réservation

#### 4.1.4 API REST

```
POST   /api/v1/payments
GET    /api/v1/payments/{id}
GET    /api/v1/payments/booking/{bookingId}
GET    /api/v1/payments/customer/{customerId}
POST   /api/v1/payments/{id}/refund
POST   /api/v1/payments/{id}/retry

POST   /api/v1/webhooks/payment (endpoint public)
```

#### 4.1.5 Communication Feign

```java
@FeignClient(name = "booking-service")
public interface BookingServiceClient {
    @PatchMapping("/api/v1/bookings/{id}/confirm")
    void confirmBooking(@PathVariable UUID id);
    
    @PatchMapping("/api/v1/bookings/{id}/cancel")
    void cancelBooking(@PathVariable UUID id);
}
```

#### 4.1.6 Résilience

Appliquer Resilience4j :
- Circuit Breaker pour les appels à Booking Service
- Retry (3 tentatives avec backoff exponentiel)
- Timeout (5 secondes)
- Fallback : logger l'échec et envoyer un événement Kafka

#### 4.1.7 Tests requis

- Tests unitaires du service de paiement
- Tests de simulation (succès, échec, timeout)
- Tests d'intégration avec Booking Service (mockés)
- Tests de résilience (circuit breaker, retry)
- Tests de webhooks
- Tests de remboursement

---

### 4.2 Ticket Service

**Responsabilité :** Génération, consultation et validation des billets électroniques après confirmation de paiement.

#### 4.2.1 Architecture

```
ticket-service/
├── src/main/java/com/ticketflow/ticketservice/
│   ├── controller/
│   │   ├── TicketController.java
│   │   └── ValidationController.java
│   ├── service/
│   │   ├── TicketService.java
│   │   ├── TicketGeneratorService.java
│   │   └── QRCodeService.java
│   ├── repository/
│   │   └── TicketRepository.java
│   ├── entity/
│   │   └── Ticket.java
│   ├── dto/
│   │   ├── TicketResponse.java
│   │   └── ValidationRequest.java
│   ├── client/
│   │   ├── BookingServiceClient.java
│   │   └── EventServiceClient.java
│   └── exception/
│       └── TicketException.java
└── resources/
    ├── application.yml
    └── db/migration/
        └── V1__create_ticket_tables.sql
```

#### 4.2.2 Entités

```java
Ticket
├── id: UUID
├── ticketNumber: String (unique, ex: TF-2024-000001)
├── bookingId: UUID
├── bookingLineId: UUID
├── customerId: UUID
├── eventId: UUID
├── tierName: String
├── qrCode: String (hash unique)
├── status: TicketStatus (ACTIVE, USED, CANCELLED)
├── issuedAt: LocalDateTime
├── validatedAt: LocalDateTime
└── validatedBy: String
```

#### 4.2.3 Fonctionnalités

**Génération de billets**
- Génération automatique après confirmation de réservation
- Un billet par place réservée
- Génération de numéro de billet unique
- Génération de QR code unique et sécurisé
- Association au client, événement et ligne de réservation

**Consultation**
- Récupération des billets d'une réservation
- Récupération des billets d'un client
- Récupération d'un billet par ID ou numéro
- Affichage du QR code

**Validation**
- Validation d'un billet via QR code
- Vérification de l'authenticité
- Vérification du statut (non utilisé)
- Marquer comme utilisé
- Enregistrer la date et l'utilisateur de validation

**Annulation**
- Annulation de tous les billets d'une réservation annulée
- Marquer comme CANCELLED

#### 4.2.4 API REST

```
POST   /api/v1/tickets/generate/{bookingId}
GET    /api/v1/tickets/{id}
GET    /api/v1/tickets/number/{ticketNumber}
GET    /api/v1/tickets/booking/{bookingId}
GET    /api/v1/tickets/customer/{customerId}
POST   /api/v1/tickets/{id}/validate
PATCH  /api/v1/tickets/{id}/cancel
GET    /api/v1/tickets/{id}/qrcode (retourne l'image)
```

#### 4.2.5 Logique de QR Code

Utiliser une bibliothèque comme `com.google.zxing` pour générer un QR code contenant :
```json
{
  "ticketId": "uuid",
  "ticketNumber": "TF-2024-000001",
  "hash": "signature HMAC du ticket"
}
```

La validation consiste à :
1. Décoder le QR code
2. Vérifier la signature HMAC
3. Vérifier que le ticket existe et est ACTIVE
4. Marquer comme USED

#### 4.2.6 Tests requis

- Tests de génération de billets
- Tests de QR code (génération et validation)
- Tests de validation de billets
- Tests d'intégration avec Booking Service
- Tests de sécurité (tentative de validation d'un billet falsifié)

---

### 4.3 Notification Service

**Responsabilité :** Envoi de notifications par email et SMS suite aux événements métier (réservation, paiement, confirmation, rappel).

#### 4.3.1 Architecture

```
notification-service/
├── src/main/java/com/ticketflow/notificationservice/
│   ├── listener/
│   │   ├── BookingEventListener.java
│   │   ├── PaymentEventListener.java
│   │   └── TicketEventListener.java
│   ├── service/
│   │   ├── NotificationService.java
│   │   ├── EmailService.java
│   │   ├── SmsService.java
│   │   └── TemplateService.java
│   ├── repository/
│   │   └── NotificationHistoryRepository.java
│   ├── entity/
│   │   └── NotificationHistory.java
│   ├── dto/
│   │   ├── NotificationEvent.java
│   │   └── NotificationRequest.java
│   ├── config/
│   │   ├── KafkaConsumerConfig.java
│   │   └── EmailConfig.java
│   └── exception/
│       └── NotificationException.java
└── resources/
    ├── application.yml
    ├── templates/
    │   ├── booking-confirmation.html
    │   ├── payment-success.html
    │   └── ticket-ready.html
    └── db/migration/
        └── V1__create_notification_tables.sql
```

#### 4.3.2 Entités

```java
NotificationHistory
├── id: UUID
├── recipientId: UUID (customerId)
├── recipientEmail: String
├── recipientPhone: String
├── type: NotificationType (EMAIL, SMS)
├── subject: String
├── content: String
├── status: NotificationStatus (SENT, FAILED, PENDING)
├── relatedEntityType: String (BOOKING, PAYMENT, TICKET)
├── relatedEntityId: UUID
└── timestamps (sentAt, createdAt)
```

#### 4.3.3 Événements Kafka à consommer

**Topic : `booking-events`**
```json
{
  "eventType": "BOOKING_CREATED",
  "bookingId": "uuid",
  "customerId": "uuid",
  "eventId": "uuid",
  "totalAmount": 150.00,
  "expirationDate": "2024-11-23T15:30:00"
}
```

**Topic : `payment-events`**
```json
{
  "eventType": "PAYMENT_SUCCESS",
  "paymentId": "uuid",
  "bookingId": "uuid",
  "customerId": "uuid",
  "amount": 150.00
}
```

**Topic : `ticket-events`**
```json
{
  "eventType": "TICKETS_GENERATED",
  "bookingId": "uuid",
  "customerId": "uuid",
  "ticketIds": ["uuid1", "uuid2"]
}
```

#### 4.3.4 Fonctionnalités

**Notifications de réservation**
- Email de confirmation de réservation avec détails
- Rappel d'expiration imminente (5 minutes avant)

**Notifications de paiement**
- Email de succès de paiement
- Email d'échec de paiement avec instructions

**Notifications de billets**
- Email avec billets électroniques attachés (PDF)
- Lien de téléchargement des billets

**Notifications d'événement**
- Rappel 24h avant l'événement
- Notification d'annulation d'événement

**Historique**
- Enregistrement de toutes les notifications envoyées
- Consultation de l'historique par client

#### 4.3.5 API REST (optionnelle, pour admin)

```
GET    /api/v1/notifications/customer/{customerId}
GET    /api/v1/notifications/{id}
POST   /api/v1/notifications/resend/{id}
```

#### 4.3.6 Configuration Email

Utiliser Spring Mail avec un service SMTP (ex: Mailtrap pour le développement, SendGrid pour la production).

```yaml
spring:
  mail:
    host: smtp.mailtrap.io
    port: 2525
    username: ${MAIL_USERNAME}
    password: ${MAIL_PASSWORD}
```

#### 4.3.7 Tests requis

- Tests des listeners Kafka
- Tests d'envoi d'email (avec mock)
- Tests d'envoi de SMS (avec mock)
- Tests de génération de templates
- Tests d'enregistrement de l'historique
- Tests d'idempotence (ne pas envoyer deux fois la même notification)

---

### 4.4 AI Assistant Service

**Responsabilité :** Assistant conversationnel intelligent permettant aux utilisateurs de rechercher des événements, obtenir des recommandations et consulter leurs réservations via langage naturel.

#### 4.4.1 Architecture

```
ai-assistant-service/
├── src/main/java/com/ticketflow/aiassistant/
│   ├── controller/
│   │   └── ChatController.java
│   ├── service/
│   │   ├── ChatService.java
│   │   ├── RAGService.java
│   │   └── EmbeddingService.java
│   ├── client/
│   │   ├── EventServiceClient.java
│   │   ├── BookingServiceClient.java
│   │   └── CustomerServiceClient.java
│   ├── dto/
│   │   ├── ChatRequest.java
│   │   ├── ChatResponse.java
│   │   └── ConversationContext.java
│   ├── config/
│   │   ├── SpringAIConfig.java
│   │   └── VectorStoreConfig.java
│   └── exception/
│       └── AIException.java
└── resources/
    └── application.yml
```

#### 4.4.2 Fonctionnalités

**Recherche conversationnelle**
- Comprendre les intentions utilisateur ("concerts de jazz à Paris")
- Extraire les critères de recherche (lieu, date, catégorie)
- Interroger Event Service avec les critères
- Présenter les résultats de manière conversationnelle

**Recommandations personnalisées**
- Analyser les préférences du client (via Customer Service)
- Recommander des événements pertinents
- Suggérer des événements similaires à ceux déjà réservés

**Assistance à la réservation**
- Guider l'utilisateur dans le processus de réservation
- Répondre aux questions sur les offres de billets
- Consulter les disponibilités

**Consultation de compte**
- Récupérer les réservations du client
- Afficher les détails d'une réservation
- Fournir le statut de paiement

**RAG (Retrieval-Augmented Generation)**
- Base de connaissances sur les lieux, événements passés
- Réponses enrichies avec contexte métier
- Mise à jour automatique de la base vectorielle

#### 4.4.3 API REST

```
POST   /api/v1/chat
POST   /api/v1/chat/session
GET    /api/v1/chat/history/{sessionId}
DELETE /api/v1/chat/session/{sessionId}
```

**Exemple de requête :**
```json
{
  "sessionId": "uuid",
  "customerId": "uuid",
  "message": "Je cherche un concert de rock à Paris en décembre"
}
```

**Exemple de réponse :**
```json
{
  "sessionId": "uuid",
  "message": "J'ai trouvé 3 concerts de rock à Paris en décembre...",
  "suggestions": ["Voir les détails", "Réserver maintenant"],
  "events": [...]
}
```

#### 4.4.4 Technologies

- **Spring AI** : Framework d'intégration LLM
- **OpenAI GPT-4** ou **Ollama (local)** : Modèle de langage
- **PGVector** ou **Chroma** : Base vectorielle pour RAG
- **LangChain4j** (optionnel) : Orchestration avancée

#### 4.4.5 Sécurité

- L'assistant ne doit accéder qu'aux données du client authentifié
- Pas d'accès aux données sensibles (paiements, mots de passe)
- Validation des permissions via MCP Tool Server

#### 4.4.6 Tests requis

- Tests des intents (classification des intentions)
- Tests de génération de réponse
- Tests d'intégration avec les microservices
- Tests de recommandation
- Tests de sécurité (accès aux données)

---

### 4.5 MCP Tool Server

**Responsabilité :** Exposition contrôlée des outils métier (fonctions) à l'AI Assistant selon le protocole Model Context Protocol (MCP).

#### 4.5.1 Concept

Le MCP Tool Server agit comme une couche d'abstraction entre l'IA et les microservices métier. Il expose des "tools" que l'IA peut appeler, avec validation des permissions et formatage des données.

#### 4.5.2 Architecture

```
mcp-tool-server/
├── src/main/java/com/ticketflow/mcptools/
│   ├── controller/
│   │   └── MCPController.java
│   ├── service/
│   │   ├── ToolRegistryService.java
│   │   └── ToolExecutionService.java
│   ├── tool/
│   │   ├── SearchEventsTool.java
│   │   ├── GetBookingTool.java
│   │   ├── CheckAvailabilityTool.java
│   │   └── GetCustomerPreferencesTool.java
│   ├── client/
│   │   ├── EventServiceClient.java
│   │   ├── BookingServiceClient.java
│   │   └── CustomerServiceClient.java
│   ├── dto/
│   │   ├── ToolDefinition.java
│   │   ├── ToolRequest.java
│   │   └── ToolResponse.java
│   └── security/
│       └── PermissionValidator.java
└── resources/
    └── application.yml
```

#### 4.5.3 Outils exposés

**search_events**
```json
{
  "name": "search_events",
  "description": "Search for events by criteria",
  "parameters": {
    "query": "string",
    "category": "string",
    "city": "string",
    "dateFrom": "date",
    "dateTo": "date"
  }
}
```

**get_customer_bookings**
```json
{
  "name": "get_customer_bookings",
  "description": "Get bookings for a customer",
  "parameters": {
    "customerId": "uuid"
  },
  "permissions": ["CUSTOMER_OWNER"]
}
```

**check_availability**
```json
{
  "name": "check_availability",
  "description": "Check ticket availability for an event",
  "parameters": {
    "eventId": "uuid"
  }
}
```

**get_event_details**
```json
{
  "name": "get_event_details",
  "description": "Get detailed information about an event",
  "parameters": {
    "eventId": "uuid"
  }
}
```

#### 4.5.4 API REST

```
GET    /api/v1/mcp/tools (liste des outils disponibles)
POST   /api/v1/mcp/execute (exécuter un outil)
```

**Exemple de requête :**
```json
{
  "tool": "search_events",
  "parameters": {
    "category": "CONCERT",
    "city": "Paris"
  },
  "context": {
    "customerId": "uuid",
    "sessionId": "uuid"
  }
}
```

#### 4.5.5 Sécurité

- Validation des permissions avant exécution
- Rate limiting par session
- Logging de toutes les invocations
- Sanitization des paramètres

#### 4.5.6 Tests requis

- Tests d'enregistrement des outils
- Tests d'exécution des outils
- Tests de validation des permissions
- Tests d'intégration avec AI Assistant

---

## 5. Architecture technique cible

### 5.1 Structure standard d'un microservice

Chaque microservice doit respecter cette structure :

```
microservice-name/
├── src/
│   ├── main/
│   │   ├── java/com/ticketflow/servicename/
│   │   │   ├── ServiceNameApplication.java
│   │   │   ├── controller/          # REST endpoints
│   │   │   ├── service/             # Logique métier
│   │   │   ├── repository/          # Accès données
│   │   │   ├── entity/              # Entités JPA
│   │   │   ├── dto/                 # Data Transfer Objects
│   │   │   │   ├── request/
│   │   │   │   └── response/
│   │   │   ├── mapper/              # Entity ↔ DTO
│   │   │   ├── exception/           # Exceptions métier
│   │   │   ├── client/              # Feign clients
│   │   │   ├── listener/            # Kafka listeners (si applicable)
│   │   │   ├── producer/            # Kafka producers (si applicable)
│   │   │   ├── config/              # Configuration Spring
│   │   │   │   ├── FeignConfig.java
│   │   │   │   ├── ResilienceConfig.java
│   │   │   │   ├── KafkaConfig.java
│   │   │   │   └── SwaggerConfig.java
│   │   │   └── security/            # Configuration sécurité
│   │   └── resources/
│   │       ├── application.yml
│   │       ├── application-dev.yml
│   │       ├── application-prod.yml
│   │       └── db/migration/
│   │           ├── V1__initial_schema.sql
│   │           └── V2__add_new_table.sql
│   └── test/
│       ├── java/com/ticketflow/servicename/
│       │   ├── controller/          # Tests API
│       │   ├── service/             # Tests unitaires
│       │   ├── repository/          # Tests intégration DB
│       │   └── integration/         # Tests d'intégration
│       └── resources/
│           └── application-test.yml
├── pom.xml
├── Dockerfile
└── README.md
```

### 5.2 Dépendances communes

Chaque `pom.xml` doit inclure :

```xml
<dependencies>
    <!-- Spring Boot -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
    
    <!-- Spring Cloud -->
    <dependency>
        <groupId>org.springframework.cloud</groupId>
        <artifactId>spring-cloud-starter-netflix-eureka-client</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.cloud</groupId>
        <artifactId>spring-cloud-starter-config</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.cloud</groupId>
        <artifactId>spring-cloud-starter-openfeign</artifactId>
    </dependency>
    
    <!-- Resilience4j -->
    <dependency>
        <groupId>io.github.resilience4j</groupId>
        <artifactId>resilience4j-spring-boot3</artifactId>
    </dependency>
    
    <!-- PostgreSQL -->
    <dependency>
        <groupId>org.postgresql</groupId>
        <artifactId>postgresql</artifactId>
    </dependency>
    
    <!-- Flyway -->
    <dependency>
        <groupId>org.flywaydb</groupId>
        <artifactId>flyway-core</artifactId>
    </dependency>
    
    <!-- Lombok -->
    <dependency>
        <groupId>org.projectlombok</groupId>
        <artifactId>lombok</artifactId>
    </dependency>
    
    <!-- MapStruct -->
    <dependency>
        <groupId>org.mapstruct</groupId>
        <artifactId>mapstruct</artifactId>
    </dependency>
    
    <!-- Swagger/OpenAPI -->
    <dependency>
        <groupId>org.springdoc</groupId>
        <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    </dependency>
    
    <!-- Tests -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-test</artifactId>
        <scope>test</scope>
    </dependency>
    <dependency>
        <groupId>org.testcontainers</groupId>
        <artifactId>postgresql</artifactId>
        <scope>test</scope>
    </dependency>
</dependencies>
```

### 5.3 Configuration standard

Chaque `application.yml` :

```yaml
spring:
  application:
    name: service-name
  
  datasource:
    url: jdbc:postgresql://localhost:5432/ticketflow_service
    username: ${DB_USERNAME:postgres}
    password: ${DB_PASSWORD:postgres}
  
  jpa:
    hibernate:
      ddl-auto: validate
    show-sql: false
    properties:
      hibernate:
        format_sql: true
  
  flyway:
    enabled: true
    baseline-on-migrate: true

eureka:
  client:
    service-url:
      defaultZone: http://localhost:8761/eureka/
  instance:
    prefer-ip-address: true

server:
  port: 0  # Port aléatoire

management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus
  tracing:
    sampling:
      probability: 1.0

resilience4j:
  circuitbreaker:
    configs:
      default:
        sliding-window-size: 10
        failure-rate-threshold: 50
        wait-duration-in-open-state: 10000
  retry:
    configs:
      default:
        max-attempts: 3
        wait-duration: 1000

springdoc:
  api-docs:
    path: /api-docs
  swagger-ui:
    path: /swagger-ui.html
```

---

## 6. Communication inter-services

### 6.1 OpenFeign — Communication REST synchrone

#### 6.1.1 Principe

Les microservices communiquent entre eux via des clients REST déclaratifs Feign.

#### 6.1.2 Exemple de client Feign

```java
@FeignClient(
    name = "event-service",
    configuration = FeignConfig.class
)
public interface EventServiceClient {
    
    @GetMapping("/api/v1/events/{id}")
    EventResponse getEvent(@PathVariable UUID id);
    
    @GetMapping("/api/v1/events/{eventId}/ticket-tiers")
    List<TicketTierResponse> getTicketTiers(@PathVariable UUID eventId);
}
```

#### 6.1.3 Configuration Feign

```java
@Configuration
public class FeignConfig {
    
    @Bean
    public Logger.Level feignLoggerLevel() {
        return Logger.Level.FULL;
    }
    
    @Bean
    public ErrorDecoder errorDecoder() {
        return new CustomFeignErrorDecoder();
    }
}
```

#### 6.1.4 Gestion des erreurs

```java
public class CustomFeignErrorDecoder implements ErrorDecoder {
    
    @Override
    public Exception decode(String methodKey, Response response) {
        switch (response.status()) {
            case 404:
                return new ResourceNotFoundException("Resource not found");
            case 503:
                return new ServiceUnavailableException("Service unavailable");
            default:
                return new FeignException.FeignServerException(
                    response.status(),
                    "Error calling service",
                    response.request(),
                    null,
                    null
                );
        }
    }
}
```

### 6.2 Resilience4j — Résilience et tolérance aux pannes

#### 6.2.1 Circuit Breaker

```java
@Service
public class BookingService {
    
    private final EventServiceClient eventServiceClient;
    
    @CircuitBreaker(
        name = "event-service",
        fallbackMethod = "getEventFallback"
    )
    public EventResponse getEvent(UUID eventId) {
        return eventServiceClient.getEvent(eventId);
    }
    
    public EventResponse getEventFallback(UUID eventId, Exception ex) {
        log.error("Event Service unavailable, returning cached data", ex);
        return getCachedEvent(eventId);
    }
}
```

#### 6.2.2 Retry

```java
@Retry(
    name = "payment-service",
    fallbackMethod = "processPaymentFallback"
)
@Timeout(name = "payment-service")
public PaymentResponse processPayment(PaymentRequest request) {
    return paymentServiceClient.processPayment(request);
}
```

#### 6.2.3 Configuration

```yaml
resilience4j:
  circuitbreaker:
    instances:
      event-service:
        sliding-window-size: 10
        failure-rate-threshold: 50
        wait-duration-in-open-state: 10s
        permitted-number-of-calls-in-half-open-state: 3
  
  retry:
    instances:
      payment-service:
        max-attempts: 3
        wait-duration: 1s
        exponential-backoff-multiplier: 2
        retry-exceptions:
          - java.net.ConnectException
          - feign.RetryableException
  
  timeout:
    instances:
      payment-service:
        timeout-duration: 5s
```

### 6.3 Apache Kafka — Communication asynchrone

#### 6.3.1 Principe

Utiliser Kafka pour les communications événementielles entre services, notamment pour :
- Notifications après création/confirmation de réservation
- Génération de billets après paiement
- Mise à jour du cache
- Audit et logs

#### 6.3.2 Topics Kafka

| Topic | Producteur | Consommateur | Événements |
|-------|------------|--------------|------------|
| `booking-events` | Booking Service | Notification Service, Ticket Service | BOOKING_CREATED, BOOKING_CONFIRMED, BOOKING_CANCELLED, BOOKING_EXPIRED |
| `payment-events` | Payment Service | Booking Service, Notification Service | PAYMENT_PENDING, PAYMENT_SUCCESS, PAYMENT_FAILED, PAYMENT_REFUNDED |
| `ticket-events` | Ticket Service | Notification Service | TICKETS_GENERATED, TICKET_VALIDATED, TICKET_CANCELLED |
| `event-events` | Event Service | Booking Service, Notification Service | EVENT_PUBLISHED, EVENT_CANCELLED, EVENT_UPDATED |

#### 6.3.3 Exemple de producer

```java
@Service
@RequiredArgsConstructor
public class BookingEventProducer {
    
    private final KafkaTemplate<String, BookingEvent> kafkaTemplate;
    
    public void publishBookingCreated(Booking booking) {
        BookingEvent event = BookingEvent.builder()
            .eventType(EventType.BOOKING_CREATED)
            .bookingId(booking.getId())
            .customerId(booking.getCustomerId())
            .eventId(booking.getEventId())
            .totalAmount(booking.getTotalAmount())
            .timestamp(Instant.now())
            .build();
        
        kafkaTemplate.send("booking-events", booking.getId().toString(), event);
    }
}
```

#### 6.3.4 Exemple de consumer

```java
@Service
@Slf4j
public class BookingEventListener {
    
    @KafkaListener(
        topics = "booking-events",
        groupId = "notification-service"
    )
    public void handleBookingEvent(BookingEvent event) {
        log.info("Received booking event: {}", event);
        
        switch (event.getEventType()) {
            case BOOKING_CREATED:
                sendBookingConfirmationEmail(event);
                break;
            case BOOKING_CONFIRMED:
                sendBookingSuccessEmail(event);
                break;
            case BOOKING_CANCELLED:
                sendCancellationEmail(event);
                break;
        }
    }
}
```

#### 6.3.5 Configuration Kafka

```yaml
spring:
  kafka:
    bootstrap-servers: localhost:9092
    producer:
      key-serializer: org.apache.kafka.common.serialization.StringSerializer
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer
    consumer:
      key-deserializer: org.apache.kafka.common.serialization.StringDeserializer
      value-deserializer: org.springframework.kafka.support.serializer.JsonDeserializer
      properties:
        spring.json.trusted.packages: "com.ticketflow.*"
      enable-auto-commit: false
    listener:
      ack-mode: manual
```

#### 6.3.6 Idempotence et gestion des doublons

Chaque événement doit avoir un ID unique. Les consommateurs doivent vérifier s'ils ont déjà traité l'événement.

```java
@Entity
public class ProcessedEvent {
    @Id
    private UUID eventId;
    private Instant processedAt;
}

@Service
public class IdempotentEventHandler {
    
    @Transactional
    public void handleEvent(UUID eventId, Runnable handler) {
        if (processedEventRepository.existsById(eventId)) {
            log.info("Event already processed: {}", eventId);
            return;
        }
        
        handler.run();
        
        processedEventRepository.save(new ProcessedEvent(eventId, Instant.now()));
    }
}
```

### 6.4 Ordre d'intégration

1. **Phase 1** : OpenFeign et Resilience4j (communication synchrone)
   - Booking ↔ Event
   - Booking ↔ Customer
   - Booking ↔ Payment
   - Ticket ↔ Booking

2. **Phase 2** : Kafka (communication asynchrone)
   - Booking → Notification
   - Payment → Notification
   - Ticket → Notification

---

## 7. Infrastructure et services transverses

### 7.1 API Gateway

**Responsabilité :** Point d'entrée unique, routage, rate limiting, authentification.

#### 7.1.1 Fonctionnalités à finaliser

- Routage dynamique vers les services (via Eureka)
- Filtres de pré-traitement (logging, validation JWT)
- Filtres de post-traitement (ajout de headers, CORS)
- Rate limiting par utilisateur/IP
- Circuit breaker global
- Transformation de requêtes/réponses
- Documentation agrégée (Swagger)

#### 7.1.2 Configuration

```yaml
spring:
  cloud:
    gateway:
      routes:
        - id: event-service
          uri: lb://event-service
          predicates:
            - Path=/api/v1/events/**
          filters:
            - name: CircuitBreaker
              args:
                name: event-service-cb
                fallbackUri: forward:/fallback/events
        
        - id: booking-service
          uri: lb://booking-service
          predicates:
            - Path=/api/v1/bookings/**
          filters:
            - name: RequestRateLimiter
              args:
                redis-rate-limiter.replenishRate: 10
                redis-rate-limiter.burstCapacity: 20
        
        - id: customer-service
          uri: lb://customer-service
          predicates:
            - Path=/api/v1/customers/**
```

#### 7.1.3 Filtres personnalisés

```java
@Component
public class AuthenticationFilter implements GlobalFilter {
    
    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String token = exchange.getRequest().getHeaders().getFirst("Authorization");
        
        if (token == null || !validateToken(token)) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }
        
        return chain.filter(exchange);
    }
}
```

### 7.2 Eureka Discovery Server

**Responsabilité :** Registre de services, découverte automatique.

#### 7.2.1 Configuration

```yaml
server:
  port: 8761

eureka:
  client:
    register-with-eureka: false
    fetch-registry: false
  server:
    enable-self-preservation: false
```

#### 7.2.2 Dashboard

Accessible sur `http://localhost:8761`

### 7.3 Config Server

**Responsabilité :** Centralisation de la configuration, rafraîchissement dynamique.

#### 7.3.1 Fonctionnalités à finaliser

- Repository Git pour les configurations
- Profils par environnement (dev, prod)
- Chiffrement des secrets
- Rafraîchissement dynamique avec `/actuator/refresh`
- Fallback en cas d'indisponibilité

#### 7.3.2 Configuration

```yaml
spring:
  cloud:
    config:
      server:
        git:
          uri: https://github.com/kahaidous/ticketflow-config
          default-label: main
          search-paths: configs/{application}
        encrypt:
          enabled: true
```

#### 7.3.3 Structure du repository de configuration

```
ticketflow-config/
├── configs/
│   ├── event-service/
│   │   ├── event-service-dev.yml
│   │   └── event-service-prod.yml
│   ├── booking-service/
│   │   ├── booking-service-dev.yml
│   │   └── booking-service-prod.yml
│   └── ...
└── application.yml (configuration commune)
```

---

## 8. Sécurité et authentification

### 8.1 Keycloak

**Responsabilité :** Gestion de l'authentification et des autorisations (OIDC/OAuth2).

#### 8.1.1 Configuration Keycloak

**Realm :** `ticketflow`

**Clients :**
- `ticketflow-frontend` (application Angular)
- `ticketflow-admin` (interface d'administration)

**Rôles :**
- `CUSTOMER` : Client standard
- `ORGANIZER` : Organisateur d'événements
- `ADMIN` : Administrateur système
- `VALIDATOR` : Validateur de billets

#### 8.1.2 Intégration Spring Security

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
</dependency>
```

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: http://localhost:8080/realms/ticketflow
          jwk-set-uri: http://localhost:8080/realms/ticketflow/protocol/openid-connect/certs
```

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {
    
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/v1/events/**").permitAll()
                .requestMatchers("/api/v1/bookings/**").hasRole("CUSTOMER")
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .oauth2ResourceServer(oauth2 -> oauth2.jwt());
        
        return http.build();
    }
}
```

#### 8.1.3 Annotations de sécurité

```java
@PreAuthorize("hasRole('CUSTOMER')")
public BookingResponse createBooking(CreateBookingRequest request) {
    // ...
}

@PreAuthorize("hasRole('ORGANIZER') and @eventSecurity.isOwner(#eventId, authentication)")
public void updateEvent(UUID eventId, EventRequest request) {
    // ...
}
```

### 8.2 Gestion des permissions

Chaque microservice doit valider les permissions selon les règles métier :
- Un client ne peut consulter que ses propres réservations
- Un organisateur ne peut modifier que ses propres événements
- Un validateur ne peut valider que les billets des événements qui lui sont assignés

### 8.3 Protection des API internes

Les API de communication inter-services (Feign) doivent être protégées par un token technique.

---

## 9. Frontend Angular

### 9.1 Structure du projet Angular

```
ticketflow-frontend/
├── src/
│   ├── app/
│   │   ├── core/                   # Services singleton, guards, interceptors
│   │   │   ├── auth/
│   │   │   ├── guards/
│   │   │   ├── interceptors/
│   │   │   └── services/
│   │   ├── shared/                 # Composants, pipes, directives partagés
│   │   │   ├── components/
│   │   │   ├── pipes/
│   │   │   └── directives/
│   │   ├── features/               # Modules fonctionnels
│   │   │   ├── home/
│   │   │   ├── events/
│   │   │   ├── booking/
│   │   │   ├── customer/
│   │   │   ├── organizer/
│   │   │   ├── admin/
│   │   │   └── ai-assistant/
│   │   ├── models/
│   │   └── app.module.ts
│   ├── assets/
│   ├── environments/
│   └── styles/
├── angular.json
├── package.json
└── tsconfig.json
```

### 9.2 Modules fonctionnels

#### 9.2.1 Module Home (Public)

**Route :** `/`

**Fonctionnalités :**
- Page d'accueil avec événements à la une
- Recherche rapide
- Filtres (catégorie, date, lieu)
- Catalogue paginé des événements
- Détail d'un événement

**Composants :**
- `HomeComponent`
- `EventListComponent`
- `EventCardComponent`
- `EventDetailComponent`
- `SearchBarComponent`
- `FilterPanelComponent`

#### 9.2.2 Module Auth

**Routes :** `/login`, `/register`, `/forgot-password`

**Fonctionnalités :**
- Inscription client
- Connexion (intégration Keycloak)
- Déconnexion
- Récupération de mot de passe

**Services :**
- `AuthService` (interface avec Keycloak)
- `TokenService`

#### 9.2.3 Module Customer

**Routes :** `/customer/*`

**Fonctionnalités :**
- Tableau de bord client
- Profil et préférences
- Historique des réservations
- Détails d'une réservation
- Téléchargement des billets
- Annulation de réservation

**Composants :**
- `CustomerDashboardComponent`
- `CustomerProfileComponent`
- `BookingHistoryComponent`
- `BookingDetailComponent`
- `TicketViewComponent`

#### 9.2.4 Module Booking

**Routes :** `/booking/*`

**Fonctionnalités :**
- Sélection d'offres de billets
- Choix de la quantité
- Panier
- Formulaire de réservation
- Paiement
- Confirmation

**Composants :**
- `TicketSelectionComponent`
- `BookingCartComponent`
- `CheckoutComponent`
- `PaymentComponent`
- `ConfirmationComponent`

**Services :**
- `CartService`
- `BookingService`
- `PaymentService`

#### 9.2.5 Module Organizer

**Routes :** `/organizer/*`

**Fonctionnalités :**
- Création d'événements
- Gestion des événements (liste, modification, annulation)
- Gestion des lieux
- Gestion des offres de billets
- Statistiques de vente
- Validation des billets

**Composants :**
- `OrganizerDashboardComponent`
- `EventFormComponent`
- `EventListComponent`
- `TicketTierFormComponent`
- `SalesStatisticsComponent`
- `TicketValidatorComponent`

#### 9.2.6 Module Admin

**Routes :** `/admin/*`

**Fonctionnalités :**
- Gestion des utilisateurs
- Gestion des catégories
- Modération des événements
- Statistiques globales
- Configuration système

**Composants :**
- `AdminDashboardComponent`
- `UserManagementComponent`
- `CategoryManagementComponent`
- `SystemConfigComponent`

#### 9.2.7 Module AI Assistant

**Routes :** `/assistant`

**Fonctionnalités :**
- Interface de chat
- Recherche conversationnelle
- Recommandations personnalisées
- Historique de conversation

**Composants :**
- `ChatComponent`
- `MessageListComponent`
- `MessageInputComponent`
- `SuggestionChipsComponent`

**Services :**
- `ChatService` (WebSocket ou HTTP long-polling)

### 9.3 Services HTTP

Chaque service doit communiquer avec l'API Gateway.

```typescript
@Injectable({
  providedIn: 'root'
})
export class EventService {
  private apiUrl = `${environment.apiGateway}/api/v1/events`;
  
  constructor(private http: HttpClient) {}
  
  getEvents(params: EventSearchParams): Observable<PageResponse<Event>> {
    return this.http.get<PageResponse<Event>>(this.apiUrl, { params });
  }
  
  getEvent(id: string): Observable<Event> {
    return this.http.get<Event>(`${this.apiUrl}/${id}`);
  }
  
  createEvent(event: EventRequest): Observable<Event> {
    return this.http.post<Event>(this.apiUrl, event);
  }
}
```

### 9.4 Guards et interceptors

**AuthGuard :**
```typescript
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}
  
  canActivate(route: ActivatedRouteSnapshot): boolean {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return false;
    }
    
    const requiredRole = route.data['role'];
    if (requiredRole && !this.authService.hasRole(requiredRole)) {
      this.router.navigate(['/forbidden']);
      return false;
    }
    
    return true;
  }
}
```

**JwtInterceptor :**
```typescript
@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  constructor(private authService: AuthService) {}
  
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.authService.getToken();
    
    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }
    
    return next.handle(req);
  }
}
```

### 9.5 Routing

```typescript
const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'events/:id', component: EventDetailComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  {
    path: 'customer',
    canActivate: [AuthGuard],
    data: { role: 'CUSTOMER' },
    loadChildren: () => import('./features/customer/customer.module').then(m => m.CustomerModule)
  },
  {
    path: 'organizer',
    canActivate: [AuthGuard],
    data: { role: 'ORGANIZER' },
    loadChildren: () => import('./features/organizer/organizer.module').then(m => m.OrganizerModule)
  },
  {
    path: 'admin',
    canActivate: [AuthGuard],
    data: { role: 'ADMIN' },
    loadChildren: () => import('./features/admin/admin.module').then(m => m.AdminModule)
  },
  { path: 'assistant', component: ChatComponent, canActivate: [AuthGuard] },
  { path: '**', redirectTo: '' }
];
```

### 9.6 Technologies

- **Angular 17+**
- **Angular Material** ou **PrimeNG** (UI components)
- **NgRx** (gestion d'état)
- **RxJS** (programmation réactive)
- **Chart.js** (graphiques)
- **QRCode.js** (affichage de QR codes)

---

## 10. Stratégie de tests

### 10.1 Tests unitaires

**Objectif :** Tester la logique métier de manière isolée.

**Outils :** JUnit 5, Mockito, AssertJ

**Couverture attendue :** > 80%

**Exemple :**
```java
@ExtendWith(MockitoExtension.class)
class BookingServiceTest {
    
    @Mock
    private BookingRepository bookingRepository;
    
    @Mock
    private AvailabilityService availabilityService;
    
    @InjectMocks
    private BookingService bookingService;
    
    @Test
    void createBooking_WithAvailableSeats_ShouldCreateBooking() {
        // Given
        CreateBookingRequest request = createBookingRequest();
        when(availabilityService.checkAvailability(any())).thenReturn(true);
        when(bookingRepository.save(any())).thenReturn(createBooking());
        
        // When
        BookingResponse response = bookingService.createBooking(request);
        
        // Then
        assertThat(response).isNotNull();
        assertThat(response.getStatus()).isEqualTo(BookingStatus.PENDING);
        verify(bookingRepository).save(any());
    }
    
    @Test
    void createBooking_WithoutAvailableSeats_ShouldThrowException() {
        // Given
        CreateBookingRequest request = createBookingRequest();
        when(availabilityService.checkAvailability(any())).thenReturn(false);
        
        // When & Then
        assertThatThrownBy(() -> bookingService.createBooking(request))
            .isInstanceOf(InsufficientSeatsException.class);
    }
}
```

### 10.2 Tests d'intégration

**Objectif :** Tester les interactions avec la base de données et les repositories.

**Outils :** Spring Boot Test, Testcontainers

**Exemple :**
```java
@SpringBootTest
@Testcontainers
class BookingRepositoryIntegrationTest {
    
    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15");
    
    @Autowired
    private BookingRepository bookingRepository;
    
    @Test
    void findByCustomerId_ShouldReturnCustomerBookings() {
        // Given
        UUID customerId = UUID.randomUUID();
        Booking booking = createBooking(customerId);
        bookingRepository.save(booking);
        
        // When
        List<Booking> bookings = bookingRepository.findByCustomerId(customerId);
        
        // Then
        assertThat(bookings).hasSize(1);
        assertThat(bookings.get(0).getCustomerId()).isEqualTo(customerId);
    }
}
```

### 10.3 Tests API (REST)

**Objectif :** Tester les endpoints REST.

**Outils :** MockMvc, RestAssured

**Exemple :**
```java
@WebMvcTest(EventController.class)
class EventControllerTest {
    
    @Autowired
    private MockMvc mockMvc;
    
    @MockBean
    private EventService eventService;
    
    @Test
    void getEvent_WithValidId_ShouldReturnEvent() throws Exception {
        // Given
        UUID eventId = UUID.randomUUID();
        EventResponse event = createEventResponse(eventId);
        when(eventService.getEvent(eventId)).thenReturn(event);
        
        // When & Then
        mockMvc.perform(get("/api/v1/events/{id}", eventId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(eventId.toString()))
            .andExpect(jsonPath("$.name").value(event.getName()));
    }
}
```

### 10.4 Tests de concurrence

**Objectif :** Vérifier que le système gère correctement les accès concurrents (réservations simultanées).

**Exemple :**
```java
@SpringBootTest
class BookingConcurrencyTest {
    
    @Autowired
    private BookingService bookingService;
    
    @Test
    void concurrentBookings_ShouldNotExceedAvailableSeats() throws Exception {
        // Given
        UUID eventId = UUID.randomUUID();
        UUID tierId = UUID.randomUUID();
        int availableSeats = 10;
        int concurrentRequests = 20;
        
        // When
        ExecutorService executor = Executors.newFixedThreadPool(concurrentRequests);
        CountDownLatch latch = new CountDownLatch(concurrentRequests);
        AtomicInteger successCount = new AtomicInteger(0);
        
        for (int i = 0; i < concurrentRequests; i++) {
            executor.submit(() -> {
                try {
                    bookingService.createBooking(createBookingRequest(eventId, tierId, 1));
                    successCount.incrementAndGet();
                } catch (InsufficientSeatsException e) {
                    // Expected for some requests
                } finally {
                    latch.countDown();
                }
            });
        }
        
        latch.await();
        
        // Then
        assertThat(successCount.get()).isEqualTo(availableSeats);
    }
}
```

### 10.5 Tests de résilience

**Objectif :** Vérifier le comportement en cas de panne d'un service dépendant.

**Exemple :**
```java
@SpringBootTest
class BookingResilienceTest {
    
    @Autowired
    private BookingService bookingService;
    
    @MockBean
    private EventServiceClient eventServiceClient;
    
    @Test
    void createBooking_WhenEventServiceDown_ShouldUseFallback() {
        // Given
        when(eventServiceClient.getEvent(any()))
            .thenThrow(new FeignException.ServiceUnavailable("", null, null, null));
        
        // When & Then
        assertThatThrownBy(() -> bookingService.createBooking(request))
            .isInstanceOf(ServiceUnavailableException.class);
        
        // Verify circuit breaker is open after multiple failures
    }
}
```

### 10.6 Tests Kafka

**Objectif :** Vérifier la publication et la consommation d'événements.

**Outils :** Testcontainers Kafka

**Exemple :**
```java
@SpringBootTest
@Testcontainers
class BookingEventListenerTest {
    
    @Container
    static KafkaContainer kafka = new KafkaContainer(DockerImageName.parse("confluentinc/cp-kafka:7.5.0"));
    
    @Autowired
    private KafkaTemplate<String, BookingEvent> kafkaTemplate;
    
    @Autowired
    private NotificationService notificationService;
    
    @Test
    void handleBookingCreated_ShouldSendNotification() throws Exception {
        // Given
        BookingEvent event = createBookingCreatedEvent();
        
        // When
        kafkaTemplate.send("booking-events", event.getBookingId().toString(), event);
        
        // Then
        await().atMost(5, TimeUnit.SECONDS)
            .untilAsserted(() -> verify(notificationService).sendBookingConfirmation(any()));
    }
}
```

### 10.7 Tests end-to-end

**Objectif :** Tester un parcours complet utilisateur.

**Outils :** Postman/Newman, Selenium (pour le frontend)

**Scénario de test :**
1. Rechercher un événement
2. Sélectionner des billets
3. Créer une réservation
4. Effectuer un paiement
5. Vérifier la confirmation
6. Télécharger les billets
7. Valider un billet

---

## 11. Parcours utilisateur de référence

### 11.1 Parcours complet d'achat

**Acteurs :** Organisateur, Client, Système

**Étapes :**

1. **Organisateur crée un événement**
   - Se connecte à l'interface organisateur
   - Crée un événement (nom, date, lieu, description)
   - Définit les offres de billets (VIP, Standard, Balcon)
   - Publie l'événement

2. **Client découvre l'événement**
   - Visite la page d'accueil
   - Recherche "concert jazz Paris"
   - Filtre par date et catégorie
   - Consulte la liste des événements
   - Clique sur un événement pour voir les détails

3. **Client crée un compte**
   - Clique sur "S'inscrire"
   - Remplit le formulaire (nom, email, mot de passe)
   - Reçoit un email de confirmation
   - Se connecte avec ses identifiants

4. **Client sélectionne des billets**
   - Sur la page de détail de l'événement
   - Sélectionne "2x Standard" et "1x VIP"
   - Clique sur "Réserver"

5. **Booking Service crée une réservation**
   - Vérifie la disponibilité via `Availability`
   - Crée une réservation avec statut `PENDING`
   - Réduit la disponibilité temporairement
   - Définit une expiration à 15 minutes
   - Retourne l'ID de réservation

6. **Client valide la réservation**
   - Vérifie le récapitulatif
   - Clique sur "Payer"

7. **Payment Service traite le paiement**
   - Crée un paiement avec statut `PENDING`
   - Simule l'appel au processeur de paiement
   - Après succès, met à jour le statut à `SUCCESS`
   - Appelle Booking Service pour confirmer la réservation

8. **Booking Service confirme la réservation**
   - Reçoit le callback de Payment Service
   - Met à jour le statut de la réservation à `CONFIRMED`
   - Publie un événement Kafka `BOOKING_CONFIRMED`

9. **Ticket Service génère les billets**
   - Consomme l'événement Kafka `BOOKING_CONFIRMED`
   - Génère 3 billets (1 par place)
   - Crée des numéros uniques et QR codes
   - Publie un événement `TICKETS_GENERATED`

10. **Notification Service envoie les notifications**
    - Consomme les événements Kafka
    - Envoie un email de confirmation de réservation
    - Envoie un email avec les billets en pièce jointe

11. **Client consulte ses réservations**
    - Se connecte à son espace client
    - Voit sa réservation confirmée
    - Clique sur "Télécharger les billets"
    - Reçoit un PDF avec les 3 billets et QR codes

12. **Rappel avant l'événement**
    - 24h avant l'événement
    - Notification Service envoie un email de rappel

13. **Validation des billets**
    - Le jour de l'événement
    - Le validateur scanne le QR code
    - Ticket Service vérifie l'authenticité
    - Marque le billet comme `USED`
    - Affiche "Billet valide"

### 11.2 Parcours d'annulation

1. Client se connecte
2. Accède à l'historique des réservations
3. Sélectionne une réservation confirmée
4. Clique sur "Annuler"
5. Booking Service annule la réservation
6. Payment Service rembourse le paiement
7. Ticket Service annule les billets
8. Notification Service envoie un email de confirmation d'annulation

---

## 12. Plan de réalisation

### 12.1 Phase 1 : Finalisation des microservices existants (2-3 semaines)

**Sprint 1 : Event Service**
- Finaliser les entités et repositories
- Implémenter les services et contrôleurs
- Implémenter les règles métier
- Ajouter la validation
- Tests unitaires et d'intégration
- Documentation Swagger

**Sprint 2 : Booking Service**
- Finaliser la gestion de la disponibilité
- Implémenter la logique de réservation
- Implémenter la gestion des expirations
- Tests de concurrence
- Tests d'intégration

**Sprint 3 : Customer Service**
- Ajouter les préférences
- Ajouter l'historique et les statistiques
- Tests

### 12.2 Phase 2 : Développement des nouveaux microservices (3-4 semaines)

**Sprint 4 : Payment Service**
- Créer l'architecture complète
- Implémenter la simulation de paiement
- Implémenter les webhooks
- Intégrer OpenFeign avec Booking Service
- Tests de résilience

**Sprint 5 : Ticket Service**
- Créer l'architecture complète
- Implémenter la génération de billets
- Implémenter la génération de QR codes
- Implémenter la validation de billets
- Tests

**Sprint 6 : Notification Service**
- Créer l'architecture complète
- Configurer Kafka
- Implémenter les listeners
- Intégrer l'envoi d'emails
- Tests Kafka

### 12.3 Phase 3 : Communication inter-services (1-2 semaines)

**Sprint 7 : OpenFeign et Resilience4j**
- Implémenter tous les clients Feign
- Configurer Resilience4j (Circuit Breaker, Retry, Timeout)
- Tests de résilience

**Sprint 8 : Kafka**
- Configurer Kafka et les topics
- Implémenter les producers dans chaque service
- Implémenter les consumers
- Tests d'intégration

### 12.4 Phase 4 : Infrastructure et sécurité (2 semaines)

**Sprint 9 : Infrastructure**
- Finaliser API Gateway (routing dynamique, rate limiting)
- Finaliser Config Server
- Créer docker-compose complet
- Tests d'infrastructure

**Sprint 10 : Sécurité**
- Installer et configurer Keycloak
- Intégrer Spring Security dans chaque microservice
- Implémenter les guards et interceptors
- Tests de sécurité

### 12.5 Phase 5 : Frontend Angular (3-4 semaines)

**Sprint 11 : Modules publics**
- Module Home
- Module Events
- Module Auth

**Sprint 12 : Modules clients**
- Module Customer
- Module Booking
- Intégration paiement

**Sprint 13 : Modules avancés**
- Module Organizer
- Module Admin

**Sprint 14 : AI Assistant**
- Module AI Assistant (chat)
- Intégration avec le backend

### 12.6 Phase 6 : Services d'innovation (2-3 semaines)

**Sprint 15 : AI Assistant Service**
- Créer l'architecture
- Intégrer Spring AI
- Implémenter les fonctions de recherche
- Implémenter RAG
- Tests

**Sprint 16 : MCP Tool Server**
- Créer l'architecture
- Implémenter les outils
- Intégrer avec AI Assistant
- Tests de sécurité

### 12.7 Phase 7 : Tests et validation finale (1-2 semaines)

**Sprint 17 : Tests end-to-end**
- Parcours complet d'achat
- Parcours d'annulation
- Tests de charge
- Tests de sécurité

**Sprint 18 : Documentation et déploiement**
- Finaliser la documentation
- Préparer le déploiement
- Formation utilisateurs

---

## 13. Livrables attendus

### 13.1 Code source

- Repository Git complet avec tous les microservices
- Branches organisées (main, develop, feature/*)
- Commits atomiques et descriptifs
- Pull requests avec revues de code

### 13.2 Documentation

**Documentation technique :**
- README.md pour chaque microservice
- Documentation API (Swagger/OpenAPI)
- Schémas d'architecture
- Diagrammes de séquence
- Documentation des règles métier

**Documentation utilisateur :**
- Guide d'utilisation de l'interface client
- Guide d'utilisation de l'interface organisateur
- Guide d'utilisation de l'interface admin
- FAQ

**Documentation de déploiement :**
- Guide d'installation local
- Guide de déploiement en production
- Configuration des environnements

### 13.3 Tests

- Suites de tests unitaires (> 80% de couverture)
- Suites de tests d'intégration
- Collections Postman pour les tests API
- Scripts de tests de charge
- Rapports de tests

### 13.4 Infrastructure

- Fichiers Docker pour chaque microservice
- Docker Compose pour l'environnement complet
- Scripts de migration de base de données (Flyway)
- Configuration Kubernetes (optionnel)

### 13.5 Application déployée

- Environnement de développement accessible
- Environnement de démonstration accessible
- Jeux de données de test
- Accès aux dashboards (Eureka, Swagger, etc.)

---

## Conclusion

Ce cahier des charges définit la vision complète et le plan d'exécution pour finaliser TicketFlow. Le projet doit respecter une architecture microservices moderne, résiliente et évolutive.

Le travail est organisé en phases progressives, permettant de valider chaque composant avant d'intégrer le suivant. La priorité est donnée aux fonctionnalités critiques (Event, Booking, Payment, Ticket) avant d'ajouter les fonctionnalités d'innovation (AI Assistant, MCP).

Chaque microservice doit être autonome, testable et déployable indépendamment. La communication inter-services doit être robuste avec gestion des pannes et retry. La sécurité est intégrée dès le début avec Keycloak et Spring Security.

Le frontend Angular doit offrir une expérience utilisateur fluide et intuitive, avec des interfaces distinctes pour les clients, organisateurs et administrateurs.

À l'issue de ce travail, TicketFlow sera une plateforme complète, moderne et professionnelle, démontrant une maîtrise approfondie des architectures microservices et des technologies Spring Cloud.

---

**Document vivant** : Ce cahier des charges sera mis à jour au fil de l'avancement du projet pour refléter les décisions techniques et les ajustements nécessaires.
