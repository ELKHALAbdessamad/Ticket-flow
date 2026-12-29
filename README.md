# TicketFlow

Plateforme de billetterie événementielle basée sur une architecture **microservices Spring Boot 4 / Java 21**, **Angular 17+**, **Keycloak (OIDC / PKCE S256)**, **Apache Kafka**, **MySQL 8.4** et un **assistant IA connecté à MCP**.

## Architecture

```mermaid
flowchart LR
  UI["Angular Frontend (:4200)"] --> GW["Gateway API (:8080)\nJWT + Rate Limiting"]
  UI --> KC["Keycloak (:8180)\nPKCE S256"]
  GW --> EV["event-service (:8082)"]
  GW --> BK["booking-service (:8083)"]
  GW --> CU["customer-service (:8084)"]
  GW --> PY["payment-service (:8085)"]
  GW --> TK["ticket-service (:8086)\nQR Indiv. & Groupe"]
  GW --> NF["notification-service (:8087)\nHTML + Cloche"]
  GW --> AD["admin-service (:8092)\nOverview + Audit"]
  GW --> AI["ai-assistant-service (:8091)\nGemini / FAQ"]
  AI --> MCP["mcp-server (:8090)"]
  MCP --> EV
  MCP --> BK
  BK --> KF["Kafka (:9092)"]
  PY --> KF
  TK --> KF
  KF --> NF
  NF --> SMTP["Mailpit SMTP (:8025)"]
  EV & BK & CU & PY & TK & NF & AD --> DB["MySQL 8.4"]
```

## Acteurs & périmètres stricts

| Rôle | Accueil | Capacités principales |
| --- | --- | --- |
| **Visiteur** | `/` | Catalogue public, recherche, filtres rapides, favoris, export `.ics` |
| **Client (`CUSTOMER`)** | `/evenements` | Réservation, compte à rebours checkout, reçu PDF, billets verticaux PDF + QR de groupe, cloche de notifications réelles, assistant IA |
| **Organisateur (`ORGANIZER`)** | `/organizer` | Création/publication d’événements, tarifs et capacité restante, réservations, statistiques visuelles, création/affectation d’Agents d’entrée, contrôle d’entrée |
| **Agent d’entrée (`ENTRY_AGENT`)** | `/controle-entrees` | Isolation stricte (aucun accès catalogue/revenus/chatbot), contrôle par code prioritaire + caméra optionnelle, compteur Jour J en direct, son/vibration, historique de session |
| **Administrateur (`ADMIN`)** | `/administration` | KPIs réels, rapprochement réservations/paiements, graphiques, CRUD catégories/lieux, création/suppression de comptes par rôle, supervision et audit |

## Démarrage local

```powershell
# 1. Pile backend (MySQL, Kafka, Keycloak, Mailpit, Gateway, microservices, MCP & IA)
docker compose -f compose.yaml up -d --build

# 2. Frontend Angular
npm --prefix ticketflow-frontend start -- --host 127.0.0.1 --port 4200
```

| Interface | URL |
| --- | --- |
| Application TicketFlow | `http://127.0.0.1:4200` |
| Gateway API | `http://127.0.0.1:8080` |
| Console Keycloak | `http://127.0.0.1:8180` |
| Mailpit (e-mails HTML) | `http://127.0.0.1:8025` |
| Eureka Discovery | `http://127.0.0.1:8761` |

*(Pour activer un LLM externe dans l’assistant IA, définissez `LLM_PROVIDER=gemini` et `LLM_API_KEY` dans `.env`. Sans clé, le mode FAQ intelligente + recherche catalogue MCP fonctionne automatiquement.)*

## Scénario de démonstration en 5 minutes (jury)

1. **ADMIN** : ouvrir `/administration`, présenter les KPIs réels, les barres visuelles, le rapprochement réservations/paiements et la création de compte par rôle.
2. **ORGANIZER** : ouvrir `/organizer`, montrer un événement publié, sa capacité restante et l’affectation/création d’un **Agent d’entrée**.
3. **CUSTOMER** : rechercher un événement, l’ajouter aux favoris, exporter `.ics`, réserver 3 places (compte à rebours checkout), payer → redirection auto vers **Mes billets** → télécharger le **PDF vertical** et le **reçu PDF** dans **Mes réservations**, ouvrir la **cloche de notifications** et l’**e-mail HTML dans Mailpit (`:8025`)**.
4. **AGENT D’ENTRÉE** : se connecter sur `/controle-entrees`, montrer l’isolation stricte, le compteur **Jour J**, valider un pass de groupe en `1 + 2` puis montrer le **refus au 4ᵉ scan** et l’historique de session.
5. **Assistant IA & sécurité** : interroger la bulle en bas à droite (`Trouver un événement publié`, `Voir mes réservations`, `Comment télécharger mon PDF ?`) et rappeler les tests unitaires/concurrence (`EntryControlServiceTest`: 8 scans simultanés = 5 admis / 3 refusés, rate limiting Gateway).
