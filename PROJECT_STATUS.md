# TicketFlow — État de validation

Branche locale `feature/nihmatouallah-mohamed-amine`. Dernier commit de base `30d82c7` (avec modifications locales non commitées). Pile de référence `compose.yaml`.

## Audit approfondi front-end, diagnostic chatbot & harmonisation des pages clients

- **Harmonisation visuelle complète du parcours client** (surfaces plates, `1px solid #e5dde2`, chiffres tabulaires `tabular-nums`, zéro dégradé criard dans toutes les routes actives) :
  - [event-detail.component.scss](ticketflow-frontend/src/app/components/event-detail/event-detail.component.scss), [tickets.component.scss](ticketflow-frontend/src/app/pages/tickets/tickets.component.scss), [account.component.scss](ticketflow-frontend/src/app/pages/account/account.component.scss), [bookings.component.scss](ticketflow-frontend/src/app/pages/bookings/bookings.component.scss) et [checkout.component.scss](ticketflow-frontend/src/app/pages/checkout/checkout.component.scss).
  - Seuls les deux écrans legacy **non routés** (`pages/organizer/dashboard/` et `pages/organizer/reservations-tracking/`) conservent encore d’anciens dégradés violets ; à nettoyer ultérieurement.
- **Diagnostic réel du chatbot & correctifs front-end** :
  - Constats vérifiés en live : `POST http://127.0.0.1:8080/api/assistant/conversations` répond `401` sans JWT ; Eureka enregistre uniquement `TICKET-SERVICE`, `BOOKING-SERVICE`, `CUSTOMER-SERVICE`, `PAYMENT-SERVICE`, `EVENT-SERVICE` et `GATEWAY-API` (`ai-assistant-service` et `mcp-server` sont absents de `compose.yaml` et présents seulement dans l’ancien `docker-compose.yml`).
  - Bugs identifiés : (1) `assistant.service.ts` appelait `/api/assistant` en relatif sans proxy Angular (→ `404` sur `:4200`) ; (2) `chatbot.component.ts` appelait `createConversation()` dès `ngOnInit()` même déconnecté (→ `401` au chargement) ; (3) `LlmClient.java` ne supporte que `openai`/`anthropic` et n’a pas de clé `LLM_API_KEY` locale ; (4) `mcp-server/application.yml` pointe par défaut vers `event-service:8080` et `booking-service:8080` au lieu de `8082`/`8083`.
  - Correctifs appliqués côté Angular : [assistant.service.ts](ticketflow-frontend/src/app/services/assistant.service.ts) (`${environment.apiUrl}/api/assistant`), [chatbot.component.ts](ticketflow-frontend/src/app/components/chatbot/chatbot.component.ts), [chatbot.component.html](ticketflow-frontend/src/app/components/chatbot/chatbot.component.html) et [chatbot.component.scss](ticketflow-frontend/src/app/components/chatbot/chatbot.component.scss) (initialisation paresseuse à l’ouverture si connecté, écran de connexion sinon, repli honnête avec raccourcis catalogue/réservations/billets si le service est arrêté, fermeture `Échap`, auto-scroll, icônes SVG monochromes, design plat aubergine/prune).
- **Constat `notification-service`** : Mailpit (`ticket-flow-smtp-1` sur `http://127.0.0.1:8025`) est actif ; `NotificationSender.java` envoie actuellement un e-mail texte d’une ligne avec un lien brut vers l’API JSON (`/api/v1/tickets/booking/{id}`). Une amélioration majeure consiste à envoyer des e-mails HTML liés à Angular (`/billets?reservation={id}`) et à ajouter un centre de notifications in-app.
- **Tests vérifiés après ces changements** :
  - `npm --prefix ticketflow-frontend run build` : **réussi** (`435,16 kB` initial ; warnings CommonJS préexistants `jspdf`/`canvg`).
  - `npm --prefix ticketflow-frontend test -- --watch=false --browsers=ChromeHeadless` : **6/6 réussis** (`0,504 s`).

## Isolation stricte `ENTRY_AGENT`, contrôle par code prioritaire & refonte éditoriale sobre

- **Retour manuel utilisateur conservé** : la validation des entrées (par code) a déjà été testée manuellement par le demandeur et fonctionne correctement ; aucune logique métier ni backend de validation n’a été modifiée.
- **Isolation stricte `ENTRY_AGENT`** :
  - `ticketflow-frontend/src/app/app.component.html` : logo redirigé vers `/controle-entrees`, lien `Événements`, pied de page (`<app-footer>`) et `<app-chatbot>` masqués pour un compte `ENTRY_AGENT`.
  - `ticketflow-frontend/src/app/app.routes.ts` : garde `entryAgentOnlyRedirect` appliquée sur `/`, `/evenements`, `/events/:id` et `/checkout` afin de limiter strictement l’accès à `/controle-entrees` et `/compte`.
- **Refonte éditoriale sobre (surfaces plates, `1px` hairline, zéro dégradé ni emoji dans les interfaces pro)** :
  - Tokens globaux (`src/styles.scss`) : aubergine profond `#1b1120`, accent prune/vin `#861b5a` réservé aux actions, fond chaud `#f9f7f8`, bordures `#e5dde2` et chiffres tabulaires (`tabular-nums`).
  - Header/footer et découverte publique : `app.component.*`, `components/footer/*`, `pages/home/*`, `components/event-list/*`, `components/event-search/*` (cartes affiches épurées sans pastilles flottantes).
  - Espaces professionnels : `pages/admin/admin-layout/*`, `pages/organizer/organizer-layout/*` (menus latéraux clairs à icônes SVG monochromes, repliables mobile), `pages/organizer/event-list/*`, `pages/organizer/organizer-dashboard/*` et `pages/admin/dashboard/admin-dashboard.component.scss` (cartes KPI plates sans bordures épaisses ni boutons dégradés).
  - Contrôle des entrées orienté code (`pages/organizer/entry/entry.component.ts`) : en-tête plat sobre, champ code mis en avant avec mention des formats acceptés (`TKT-…`, `TICKET:TKT-…`, `GRP-…`, `GROUP:GRP-…`), caméra reléguée en option secondaire avec note explicite pour PC/navigateurs sans `BarcodeDetector`, icônes SVG monochromes à la place des emojis et logique de vérification/validation strictement inchangée.
- **Tests et build observés** :
  - Build Angular (`npm --prefix ticketflow-frontend run build`) : **réussi** (`428,32 kB` initial ; warnings CommonJS préexistants liés à `jspdf`/`canvg`).
  - Tests Angular (`ng test --watch=false --browsers=ChromeHeadless`) : **6/6 réussis** (`0,439 s`).
  - Aucun changement backend Java sur ce lot : aucun rebuild Docker requis.
- **Reste à vérifier manuellement dans le navigateur** :
  - Parcours visuel complet ordinateur/mobile après démarrage du frontend (`npm --prefix ticketflow-frontend start -- --host 127.0.0.1 --port 4200`), notamment l’isolation `ENTRY_AGENT` (redirection vers `/controle-entrees` si navigation vers `/`, `/evenements`, `/checkout`) et la lisibilité des pages publiques, ADMIN et ORGANIZER.
  - Mot de passe local de `agent1.demo` à définir dans la console Keycloak (`http://127.0.0.1:8180` → `ticketflow` → `Users` → `agent1.demo` → `Credentials`) si non déjà défini.
  - Décision de nettoyage éventuel des deux lignes de test historiques `PAY-TEST-001` / `PAY-TEST-002` (écart `+150,00 EUR` détecté par le rapprochement).

## Création de comptes par rôle (ADMIN & ORGANIZER) & provisionnement Keycloak

- **Diagnostic & correctif Keycloak live** :
  - Constat critique : le client de service `KEYCLOAK_ROLES_CLIENT_ID` possédait `manage-users`, `view-users`, `query-users`, `query-groups`, mais **pas** `view-realm` → `GET /roles/{name}` et `GET /roles/{name}/users` renvoyaient `403`. `view-realm` a été accordé au compte de service ; vérifié en live (`ROLE CHECK OK: ENTRY_AGENT members: agent1.demo`).
  - Rôle `ENTRY_AGENT` créé dans le realm Keycloak live et ajouté dans `infra/ticketflow-realm.json` pour les imports futurs.
  - Compte de test **`agent1.demo`** (`agent1@ticketflow`, e-mail vérifié, activé, rôle `ENTRY_AGENT`) créé dans Keycloak (aucun mot de passe inscrit dans Git/chat/logs : à définir localement dans la console Keycloak → `Users` → `agent1.demo` → `Credentials`).
  - Inscription publique vérifiée : `registrationAllowed: true` avec `default-roles-ticketflow` → `CUSTOMER` uniquement, sans sélecteur de rôle.
- **ADMIN — Création & suppression de comptes (`event-service` + Angular)** :
  - `KeycloakRolesClient.java` : ajout de `createAccount(...)` et `deleteAccount(id)`.
  - `CustomerServiceClient.java` : ajout de `create(...)` pour provisionner automatiquement le profil métier lors de la création d’un `ORGANIZER` ou `ADMIN`.
  - `AdminController.java` : `POST /api/v1/admin/users/keycloak` (`ORGANIZER`, `ADMIN`, `ENTRY_AGENT`, avec rollback compensatoire si l’attribution du rôle échoue) et `DELETE /api/v1/admin/users/keycloak/{id}` (refuse l’auto-suppression et les comptes de service).
  - `admin-users.service.ts` et `admin-users.component.*` : bouton **« + Créer un compte »**, modale de création, bouton **« Supprimer »** sur les comptes éditables, et note explicite sur la politique d’inscription `Client` uniquement.
- **ORGANIZER — Création & suppression d’Agents d’entrée (`event-service` + Angular)** :
  - `EntryAgentController.java` : `POST /api/v1/management/events/{eventId}/entry-agents/create` (aucun champ de rôle côté requête — rôle forcé à `ENTRY_AGENT` côté serveur et affecté immédiatement à l’événement possédé) et `DELETE /api/v1/management/events/{eventId}/entry-agents/{agentSub}/account` (retire l’affectation et supprime le compte Keycloak uniquement s’il n’a plus d’autre affectation ni aucun rôle protégé `ADMIN`/`ORGANIZER`/`SUPPORT`).
  - `EventEntryAgentRepo.java` : ajout de `countByAgentSub`.
  - UI ajoutée dans `organizer/event-detail/event-detail.component.ts` et `organizer/entry/entry.component.ts` (`+ Créer un agent d’entrée`, `Retirer`, `Supprimer`).
- **Tests et redéploiement observés** :
  - `event-service` (`mvn -pl services/event-service test`) : **16/16 réussis, 0 échec, 8 `EventMySqlTest` ignorés** (dont **6/6** nouveaux tests dans `AccountCreationControllersTest`).
  - Build Angular (`ng build`) : **réussi** (`431.75 kB` initial ; warnings CommonJS préexistants `jspdf`/`canvg`).
  - Tests Angular (`ng test --watch=false --browsers=ChromeHeadless`) : **6/6 réussis**.
  - Docker : `event-service` reconstruit et redéployé seul (`--no-deps`), statut `healthy` vérifié. Gateway vérifié : `POST /api/v1/admin/users/keycloak`, `DELETE /api/v1/admin/users/keycloak/test`, `POST /api/v1/management/events/2/entry-agents/create`, `DELETE /api/v1/management/events/2/entry-agents/test/account` → `401` sans JWT ; `GET /api/v1/events` → `200`.

## Agent d’entrée & refonte visuelle (benchmark international)

- **Benchmark public consulté** :
  - **Eventbrite** (`eventbrite.com` / Eventbrite Organizer) : découverte par cartes fluides, tarifs transparents, barre d’action persistante sur mobile, et tableau de bord de contrôle d’entrée avec alertes explicites (`Déjà utilisé`, `Invalide`, `Annulé`) et compteurs en direct.
  - **DICE** : approche mobile-first, tunnel d’achat minimaliste, passes sécurisés et hiérarchie visuelle orientée photo/date.
  - **Fever** : narration visuelle, badges contextuels (catégorie, ville, prix) lisibles en un regard sur les cartes.
  - **Ticketmaster** : séparation nette des niveaux de tarifs (Normal / VIP / VVIP) et indicateur de retenue/disponibilité.
  - **Humanitix for Hosts** (`humanitix.com`) : interface de scan minimaliste pensée pour la file d’attente, retour visuel instantané (couleur + icône + texte) et repli saisie manuelle rapide.
- **Améliorations Agent d’entrée (`ENTRY_AGENT`)** :
  - Rôle Keycloak unique `ENTRY_AGENT` affiché partout sous le libellé **« Agent d’entrée »** avec badges colorés (`admin/users`, `account`).
  - Affectation et retrait d’agents éligibles ajoutés directement dans la fiche de chaque événement possédé (`organizer/event-detail/event-detail.component.ts`), sans donner accès à la gestion des rôles Keycloak.
  - `/controle-entrees` (`organizer/entry/entry.component.ts`) refondu pour une prise en main à une main sur téléphone : vue épurée pour l’agent (aucun revenu ni profil client), sélection de l’événement actif, caméra + saisie/lecteur QR (touche Entrée = lecture seule), statut coloré avec icône + texte, compteur dominant (**`3 places restantes sur 3`**), boutons tactiles **« Valider 1 entrée »** et **« Valider les N entrées restantes »**, bouton **« Billet suivant → »** et bandeau **« Dernière tentative »**.
- **Refonte visuelle TicketFlow (prune `#28132e` / `#93216b` & magenta `#ffa3dc`)** :
  - Design system enrichi (`styles.scss` : élévations, pills, transitions douces, focus visible et `prefers-reduced-motion`).
  - Page d’accueil éditoriale (`pages/home/*`), cartes catalogue modernes avec badges catégorie/prix (`components/event-list/*`, `components/event-search/*`), fiche événement à bloc tarifs sticky (`components/event-detail/*`), tunnel checkout en 3 étapes (`pages/checkout/*`), profil dédié avec badge de rôle (`pages/account/*`), correction du dernier bouton `$magenta`/blanc dans `admin-users.component.scss`.
- **Résultats de tests observés** :
  - Build Angular (`ng build`) : **réussi** (`430.02 kB` initial ; warnings CommonJS préexistants `jspdf`/`canvg`).
  - Tests Angular (`ng test --watch=false --browsers=ChromeHeadless`) : **6/6 réussis**.
  - `ticket-service` `EntryControlServiceTest` : **13/13 réussis, 0 échec, 0 ignoré** (incluant les 3 nouveaux scénarios **pass 3 places** : `1 + 1 + 1`, `3` d’un coup, `1 + 2` + refus après épuisement, ainsi que les 8 scans concurrents et le rejeu idempotent).
  - Aucune modification backend Java en production sur ce lot ; les 14 conteneurs Docker restent `healthy`.
- **Tests manuels restants dans le navigateur (`http://127.0.0.1:4200`)** (le sous-agent navigateur `flash` étant bloqué sur quota `429 RESOURCE_EXHAUSTED`) :
  - Parcours complet **ADMIN → ORGANIZER → CUSTOMER → AGENT D’ENTRÉE** (affectation puis retrait d’un compte `Agent d’entrée` et vérification du refus immédiat après retrait).
  - Achat d’un pass 3 places, téléchargement/impression du PDF vertical individuel et groupe, scan caméra réel sur téléphone/appareil compatible.
  - Contrôle visuel ordinateur/mobile, navigation clavier et préférence mouvement réduit.
  - Décision de nettoyage éventuel des deux lignes de test historiques `PAY-TEST-001` / `PAY-TEST-002` (écart `+150,00 EUR` détecté par le rapprochement).

## Améliorations prioritaires & validation MySQL 8.4

- **Création d’événement mobile (`organizer/event-form`)** : erreurs inline affichées près de chaque champ (y compris `fin > début`, capacité maximale du lieu et période de vente de chaque tarif `fin > début` / `fin <= début événement`), bandeau sticky « Attribuées / Restantes » avec barre de progression (vert / ambre / rouge) pendant l’ajout des tarifs, mise en page mobile avec boutons pleine largeur (`min-height: 44px`).
- **Billets & contrôle d’entrée** :
  - `pages/tickets/tickets.component.*` : bouton explicite « Voir le détail du billet / pass » ouvrant directement le détail depuis la liste ; ouverture automatique du billet ou pass de groupe correspondant lors de la redirection depuis le paiement (`?reservation={id}`).
  - `pages/tickets/ticket-pdf.ts` : PDF vertical (`105 × 196 mm`) redessiné pour la lisibilité écran et impression (cadre fin sur fond blanc, champs étiquetés séparés, ligne pointillée, QR `54 × 54 mm` entouré d’une large zone blanche).
  - `pages/organizer/entry/entry.component.ts` : bandeau chiffré massif des places restantes avant confirmation (`N place(s) restante(s) sur M`) et libellés explicites sur les boutons (`restera N−1` et `N → 0`).
- **Tableaux de bord & rapprochement des revenus** :
  - `pages/admin/dashboard/admin-dashboard.component.*` : tableau « Rapprochement réservations / paiements » comparant par devise `bookings.confirmedRevenue` et `payments.successfulRevenue` avec badge `Rapproché` / `Écart à vérifier`.
  - Périmètre `ORGANIZER` confirmé côté backend : `EventServiceClient.getManagedEvent` appelle déjà `/api/v1/management/events/{eventId}/ownership` (contrôle de propriété strict même en cas de cumul de rôles). `pages/organizer/statistics/statistics.component.html` explicite le périmètre et affiche « Places restantes ».
  - **Constat de rapprochement réel en base (`ticket-flow-mysql-1`, lecture seule)** : les réservations confirmées (`285,00 EUR` = booking 1 `185,00` + booking 2 `100,00`) correspondent exactement aux paiements réels (`27bb66a3-...` `185,00` + `e2ceb873-...` `100,00`). L’écart affiché de `+150,00 EUR` (`435,00 EUR` `SUCCESS` au total) provient de deux lignes de test historiques du `2026-12-21` laissées intactes (`PAY-TEST-001` `SUCCESS` `150,00 EUR` sur `booking_id=1`, et `PAY-TEST-002` `PENDING` `85,50 EUR` sur `booking_id=2`).
- **Tests rejoués et réussis** :
  - Build Angular (`ng build`) : **réussi** (`426.24 kB` initial ; warnings CommonJS préexistants `jspdf`/`canvg`).
  - Tests unitaires Angular (`ChromeHeadless`) : **6/6 réussis**.
  - Tests d’intégration MySQL 8.4 (conteneur isolé `tf-mysql-it` supprimé après exécution, volumes de démo préservés) : **15/15 réussis, 0 échec, 0 ignoré** (`EventMySqlTest` **8/8** en 49,85 s ; `BookingMySqlTest` **7/7** en 94,42 s).
  - Aucun fichier backend Java modifié sur ce lot ; les 14 conteneurs Docker restent `healthy`.
- **Reste à vérifier manuellement dans le navigateur** : rendu visuel mobile du formulaire d’événement, impression/scan réel du PDF vertical, et parcours authentifiés (`admin.demo`, `organizer1.demo`, `organizer2.demo`, `customer.demo`, `ENTRY_AGENT`).

## Reprise Lots 1, 2 et 3 (implémentation, tests et redéploiement)

- **Lot 1 (CUSTOMER & routage)** :
  - Correction de `app.routes.ts` (retrait du `customerOnly` erroné sur `/organizer/reservations`, suppression du doublon `billets`, ajout de `/controle-entrees`).
  - Alignement de `models/booking.model.ts` et `pages/bookings/bookings.component.*` sur le contrat backend `BookingResponse` (`lines[]`, `totalAmount`, `currency`, `PENDING_PAYMENT`, `EXPIRED`, `PAYMENT_FAILED`, annulation `200`/`202`).
  - Amélioration de `pages/checkout/checkout.component.*` pour l’état différé (liens vers `/reservations` et `/billets`) et l’échec avec reprise idempotente.
  - Refonte de `pages/tickets/tickets.component.*` et `ticket-pdf.ts` : passes de groupe (QR distinct opaque), PDF vertical individuel et groupe, repli `/api/v1/tickets/customer/me/{ticketId}/event-info` si événement clôturé.
- **Lot 2 (ADMIN & ORGANIZER)** :
  - Agrégats globaux réels exposés et raccordés : `AdminBookingController` (`GET /api/v1/admin/bookings/statistics`), `InternalPaymentStatsController` (`GET /api/v1/internal/payments/statistics`, interne), `AdminTicketStatsController` (`GET /api/v1/admin/tickets/statistics`), `OverviewService` + `GET /api/v1/admin/overview` dans `admin-service`, et affichage dans `admin-dashboard.component.*`.
  - Correction des URLs par défaut de `SupervisionService` et variables `compose.yaml` (`customer`, `payment`, `ticket`, `notification`).
  - Harmonisation et contrastes des écrans ADMIN (`dashboard`, `categories`, `venues`, `events`, modale défilante sur mobile) et navigation latérale repliable sur mobile pour ADMIN et ORGANIZER.
  - Correction des libellés devise `MAD` → `EUR` et du lien Annuler dans `organizer/event-form` et `organizer/event-detail`.
- **Lot 3 (Contrôle des entrées & QR de groupe)** :
  - `event-service` : migrations `V3__event_entry_agents.sql` (MySQL) et `V4__event_entry_agents.sql` (Postgres), entité `EventEntryAgent`, `EventEntryAgentRepo`, `EntryAgentController` (`/entry-access`, `/entry/me`, `/entry-agents`, `/candidates`), support du rôle `ENTRY_AGENT` dans `AdminController`, `KeycloakRolesClient`, `admin-users.service.ts` et `admin-users.component.ts`.
  - `ticket-service` : migration `V5__group_qr_and_entry_audit.sql`, entités `TicketGroup` (`GRP-<32 hex>`) et `EntryValidation`, `EntryControlService`, `EntryController` (`/api/v1/entries/lookup`, `/validate`, `/events/{id}/audit`), `/api/v1/tickets/customer/me/groups`, verrou pessimiste, idempotence au rejeu, journaux sans code QR ni jeton.
  - `gateway-api` : routes `/api/v1/admin/overview`, `/api/v1/entries/**`, `/api/v1/management/**` et sécurité rôle `ENTRY_AGENT` / `ORGANIZER` / `ADMIN`.
  - Frontend : route `/controle-entrees`, `auth.service.ts` (`workspacePath` pour `ENTRY_AGENT`), `entry.component.ts` (vérification sans consommation, validation 1 ou toutes restantes, caméra `BarcodeDetector` avec repli saisie, gestion des agents affectés et journal des admissions).
- **Corrections trouvées à la compilation** : ajout du paramètre `search` (`''`) dans `admin-dashboard.component.ts` (`getKeycloakUsers(0, 1, '')`) et retrait des codes billets bruts dans le log de `TicketService.cancelTicketsForBooking`.
- **Résultats de tests observés** :
  - Build Angular (`npm --prefix ticketflow-frontend run build`) : **réussi** (bundle initial 427.43 kB ; warnings CommonJS préexistants liés à `jspdf`/`canvg`).
  - Tests Angular (`ng test --watch=false --browsers=ChromeHeadless`) : **6/6 réussis**.
  - `ticket-service` (`mvn test`, puis rejeu `EntryControlServiceTest` enrichi) : **28 tests distincts réussis, 0 échec, 0 ignoré** (`EntryControlServiceTest` 10/10 incluant mauvais événement et 8 scans concurrents 5 admis / 3 refusés, `TicketServiceTest` 11/11, `BookingTicketListenerTest` 3/3, `QRCodeServiceTest` 4/4).
  - Réacteur backend (`mvn -pl services/event-service,services/booking-service,services/payment-service,services/admin-service,services/gateway-api test`) : **32 réussis, 0 échec, 15 ignorés** (`gateway-api` 1/1, `event-service` 10/10 et 8 `EventMySqlTest` ignorés, `booking-service` 9/9 et 7 `BookingMySqlTest` ignorés, `payment-service` 8/8, `admin-service` 4/4).
- **Déploiement Docker & vérifications runtime** :
  - `docker compose -f compose.yaml up -d --build event-service booking-service payment-service ticket-service admin-service gateway` : **réussi** ; les 14 conteneurs sont `healthy`.
  - MySQL : nouvelles tables `ticketflow_event.event_entry_agents`, `ticketflow_ticket.ticket_groups` et `ticketflow_ticket.entry_validations` créées via Flyway. Données préservées : 29 `DRAFT` + 1 `PUBLISHED`, 2 réservations `CONFIRMED`, 2 billets `ISSUED`, 3 paiements `SUCCESS` (435,00 EUR) + 1 `PENDING`.
  - Gateway & sécurité : `events`/`categories`/`venues` → `200` (`[TF-DEMO] Jazz au crépuscule` servi) ; `admin/overview`, `entries/lookup`, `entries/validate`, `management/events/entry/me`, `tickets/customer/me/groups`, `internal/payments/statistics`, `internal/events/1` et endpoints directs `8086`/`8083` → `401` sans JWT.
  - Supervision depuis `admin-service` : `ticket-service`, `booking-service`, `payment-service`, `customer-service`, `notification-service` → `200`. Endpoint interne `payment-service:8085/api/v1/internal/payments/statistics` vérifié (`totalPayments: 4`, `successfulPayments: 3`, `435.00 EUR`).
- **Blocages / restes à vérifier** :
  - Le sous-agent navigateur (modèle `flash`) a échoué avec `RESOURCE_EXHAUSTED (429)` (quota atteint). La vérification visuelle dans le navigateur (desktop/mobile, clavier, mouvement réduit), les parcours connectés (`admin.demo`, `organizer1.demo`, `organizer2.demo`, `customer.demo`, agent d’entrée) et le téléchargement PDF réel restent à exécuter.
  - Les conteneurs `ai-assistant-service` et `mcp-server` ne sont pas présents dans `compose.yaml` ni démarrés localement ; le parcours LLM de bout en bout reste à vérifier si la configuration LLM est ajoutée.
  - Prochaine action exacte : démarrer Angular (`npm --prefix ticketflow-frontend start -- --host 127.0.0.1 --port 4200`), ouvrir `http://127.0.0.1:4200`, valider les parcours connectés par rôle, le téléchargement PDF individuel/groupe et le refus d’accès croisé.

## Refonte des espaces et des billets

- Accueil CUSTOMER vers le catalogue, ADMIN et ORGANIZER vers leurs tableaux de bord. Le menu CUSTOMER donne accès aux réservations et aux billets. Le profil ouvre la modification sécurisée dans Keycloak.
- Un paiement confirmé renvoie automatiquement vers Mes billets. Le détail propose un PDF vertical avec le QR du billet émis par le service métier. L’horaire et le lieu sont repris du catalogue lorsqu’ils sont disponibles.
- Raccourcis ADMIN vers utilisateurs, événements, catégories, lieux et audit. Le contrôle individuel ORGANIZER vérifie le JWT et la propriété de l’événement. Un verrou transactionnel protège la transition du billet. Le rôle agent affecté, le QR de groupe et la caméra restent à réaliser. SUPPORT est reporté.
- Résultats observés. Build Angular réussi après ajout de la page de contrôle. Suite Angular 6/6 après la refonte initiale. Ticket Service 18/18. Test du générateur PDF réussi avec portrait, image embarquée, référence et rejet sans QR. Validation Compose réussie.
- Navigateur. Catalogue chargé et événement de démonstration visible. Keycloak affiche la connexion avec PKCE S256. Reprendre avec CUSTOMER pour tester le téléchargement réel, puis tester les permissions avec ADMIN et les deux ORGANIZER.

- Ticket Service reconstruit et redéployé seul avec Compose. Conteneur healthy. Dernier build Angular réussi et suite Angular rejouée avec 6 succès. Catalogue vérifié dans le navigateur avec les tarifs Normal, VIP et VVIP. La sélection VIP mène à la connexion Keycloak en conservant la destination de réservation. La validation de billet sans JWT renvoie HTTP 401 sur le port direct et via Gateway.

## Relais au binôme

- ADMIN vérifié dans Angular. Les quatre comptes Keycloak se chargent et la recherche ciblée retourne un compte.
- ORGANIZER vérifié avec les deux profils. Chacun voit ses 15 événements et le second ne peut pas ouvrir la gestion de Jazz au crépuscule du premier. Jazz au crépuscule est publié.
- CUSTOMER a réservé un billet VIP avec paiement simulé confirmé. MySQL confirme la réservation, le billet et les notifications. Le téléchargement du QR code reste à vérifier dans Angular.
- Tests ciblés réussis. Booking 9, Ticket 18, Notification 2 et Angular 6.

## Dernière reprise

- Reprise CUSTOMER après arrêt de Docker Desktop. La réservation VIP est toujours confirmée dans MySQL, avec un billet muni d’un QR, trois notifications au statut SENT et un rappel en attente. Angular a recompilé. Le délai de démarrage du contrôle de santé Keycloak est porté à 120 secondes pour éviter un échec prématuré de Compose lors d’un démarrage à froid.

- Session ADMIN vérifiée dans le navigateur. Tableau de bord chargé avec 4 comptes et 30 brouillons. Gestion des catégories accessible. La fenêtre de lieu affiche Annuler et Créer dans un panneau défilant. La réparation avec le scope `kc-admin-api` a été appliquée. La page Utilisateurs affiche quatre comptes et la recherche ciblée fonctionne.

- ADMIN Utilisateurs. Depuis Event Service, le client applicatif configuré reçoit HTTP 401 au point de délivrance du jeton Keycloak. Le mode `-RepairAdminDirectory` prépare un client de service dédié, contrôle la lecture de la liste et redéploie Event Service. Il exige la connexion locale à un administrateur Keycloak. Le client a été provisionné et la liste ADMIN a été vérifiée dans le navigateur.

- Correctifs des captures. La liste et les rôles Keycloak ADMIN appellent désormais `/api/v1/admin/users/keycloak`. Le formulaire de lieu défile dans la fenêtre. Event Service résout les profils ORGANIZER via Customer Service dans Docker. Le tableau ORGANIZER distingue une erreur de chargement d’une liste vide.
- Après redéploiement Event healthy, Gateway renvoie 200 pour 13 catégories et 21 lieux depuis l’origine Angular. Les routes ADMIN Keycloak et ORGANIZER répondent 401 sans session. Le contrôle visuel et les requêtes avec un compte connecté restent à rejouer.

- ADMIN Service ajouté au manifeste, avec schéma MySQL dédié et contrôle du rôle du realm dans le service. Conteneur healthy. Les tests HTTP intégrés confirment audit anonyme 401, ORGANIZER 403 et ADMIN 200. Le journal exporte sa page filtrée en CSV. Les opérations métier ne produisent pas encore toutes des entrées d’audit.
- Les pages ORGANIZER de réservations, statistiques et détail utilisent les API métier. La liste « Mes événements » utilise le contrat réservé au compte connecté. Les chiffres de vente codés à zéro ont été retirés et un lien ouvre les statistiques métier. La suppression est proposée pour les brouillons.
- Maven a réussi 90 tests dans le premier passage, dont 20 intégrations MySQL sur un serveur 8.4 isolé. Le premier passage a pris l’ancienne configuration de dépendances de test ADMIN. Le rejeu Gateway et ADMIN réussit, soit 94 tests distincts réussis sur les deux passages. Les 6 tests Angular réussissent.
- La commande de publication a ouvert Keycloak puis expiré sans connexion. MySQL contenait toujours 30 brouillons après cette tentative. Les parcours authentifiés et la publication réelle restent à reprendre avec les comptes de démonstration.
- Aucune intégration Telegram n’est présente dans le code applicatif ni dans Compose. Les mentions des anciens audits sont historiques.

## Fonctionnalités et données vérifiées

- Les comptes Keycloak `admin.demo`, `organizer1.demo`, `organizer2.demo` et `customer.demo` ont des e-mails vérifiés, les rôles attendus et des profils métier actifs. Le script de rattachement retrouve le profil par l’e-mail vérifié du compte réel.
- MySQL contient 13 catégories, 21 lieux dont 15 de démonstration, 30 événements de démonstration et 90 tarifs. Le rejeu conserve 15 événements par organisateur et 30 tarifs de chacun des types Normal, VIP et VVIP.
- Le formulaire ORGANIZER charge les catégories événementielles et les lieux existants. Les types de billets sont saisis séparément. Le formulaire relit les brouillons par la route de gestion et enregistre l’événement et ses tarifs dans une seule transaction.
- Le tableau ADMIN affiche les comptes et les événements issus des API. Les agrégats globaux de réservation, billets et paiements restent à connecter. Le compte ORGANIZER peut accéder uniquement à ses événements de gestion.
- MCP utilise les routes Event et Booking du Gateway. Le nouveau détail de réservation vérifie le propriétaire via le JWT. MCP local a répondu 200 sur son endpoint de santé et 401 sans authentification. Booking redéployé est healthy.

- Event Service a été reconstruit et redéployé. Gateway et Notification ont été démarrés depuis leur état Created. Les trois sont healthy. Le Gateway a répondu 200 pour le catalogue, les catégories et les lieux et 401 pour les événements ADMIN sans jeton.

## Tests et blocages

- Compilation Angular et 6 tests réussis. Chrome a chargé le catalogue et vérifié les redirections Keycloak PKCE S256 pour ADMIN et le formulaire ORGANIZER. L’outil de prise en main du navigateur a échoué à son initialisation. Les scénarios authentifiés restent à exécuter avec les comptes de démonstration.
- Les 30 événements ont été créés en brouillon. La publication via le Gateway, l’isolation réelle des deux organisateurs, les CRUD ADMIN, le parcours réservation → paiement → billet → notification, les statistiques, le CSV et l’audit restent à vérifier. Payment Service utilise le simulateur interne.
- Les appels LLM et l’assistant Angular de bout en bout restent à vérifier avec une configuration LLM.

## Démarrage local

Depuis la racine Ticket-flow.

```powershell
docker compose -f compose.yaml up -d --no-recreate
npm --prefix ticketflow-frontend start
```

Angular est accessible sur `http://127.0.0.1:4200`, Gateway sur `8080` et Keycloak sur `8180`.

Pour publier deux événements par organisateur par la règle métier et vérifier les accès croisés, ouvrir les deux connexions Keycloak demandées par la commande suivante.

```powershell
powershell -NoProfile -File .\infra\initialize-demo-accounts.ps1 -PublishDemoEvents
```
