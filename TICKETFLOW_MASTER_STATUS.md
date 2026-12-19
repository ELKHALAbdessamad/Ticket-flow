# TicketFlow — suivi central de la phase 1

Dépôt : C:\Users\Mohamd Amine\Desktop\Ticket-flow
Branche : feature/nihmatouallah-mohamed-amine
Base au démarrage : 6b36e2a. Les deux stashes et les fichiers Kiro restent en place.
Référence disponible : TicketFlow_CdC.pdf, lu précédemment en 12 pages. La variante TicketFlow_CdC(3).pdf est absente du dossier Téléchargements.

| Interface | Service Angular | API derrière le Gateway | Service propriétaire | État initial |
|---|---|---|---|---|
| Catalogue et fiche | EventService et composants catalogue | GET /api/v1/events, GET /api/v1/events/{id} | Event Service, MySQL/Flyway | PARTIAL : visibilité des tarifs validée dans les tests HTTP ciblés |
| Référentiels ADMIN | Composants catégories et lieux | /api/v1/categories, /api/v1/venues | Event Service, MySQL/Flyway | PARTIAL : CRUD et protection existants, pagination et parcours ADMIN à vérifier |
| Événements ORGANIZER | EventService | /api/v1/events/organizer/me, /api/v1/management/events/{id} | Event Service, MySQL/Flyway | PARTIAL : restriction de la liste validée dans les tests HTTP ciblés |
| Réservations ORGANIZER | Page reservations active | Endpoint organisateur absent de Booking Service | Booking Service, MySQL | MISSING |
| Statistiques et revenus | Dashboards existants | Agrégats du catalogue, réservations et paiements | Event, Booking et Payment | PARTIAL |

Les composants Kiro event-management, organizer-dashboard et reservations-tracking sont présents sans référencement dans app.routes.ts. Les routes actives restent la source d’intégration. Le script infra/mysql/init-data.sql est non suivi. Son exécution et ses quantités restent à vérifier avant toute utilisation sur des volumes existants.

Règles contrôlées dans le code : lieux positifs et réduction bloquée sous la capacité d’un événement associé. Suppression des lieux et catégories utilisés bloquée. Propriété des mutations d’événements et tarifs vérifiée avec l’identité résolue depuis l’e-mail vérifié du JWT. Le catalogue doit également masquer tout tarif de brouillon sur les URL directes.

## Journal et preuves — 19 décembre 2026

| ID | Contrôle | Résultat |
|---|---|---|
| RM-01 | Tarif direct d’un événement DRAFT puis PUBLISHED | PASS — HTTP 404 avant publication, HTTP 200 après publication |
| RM-02 | Lecture de la liste privée ORGANIZER | PASS — HTTP 401 sans jeton, HTTP 403 pour ADMIN seul |
| EVT-HTTP | EventControllerTest | PASS — 2 scénarios, 0 échec, BUILD SUCCESS |
| DEMO-01 | Compatibilité du script Kiro et des migrations | BLOCKED — le script utilise start_date et quantity_available alors que Flyway utilise start_date_time et les dates de vente des tarifs. Aucune exécution du script. |
| BOOK-01 | Réservations filtrées par propriétaire et statistiques | PARTIAL — liste paginée par événement, contrôle de propriété et test HTTP validés |

La phase 1 reste partielle. Les contrôles HTTP ciblés utilisent MockMvc et H2. MySQL a été redémarré sur 3307 avec le volume ticket-flow_mysql-data, après détection d’un conflit sur 3306. Keycloak était sain sur 8180 lors du contrôle. Les parcours Angular connectés avec les trois rôles, la persistance complète, l’audit et les statistiques restent à valider.

| ID | Contrôle | Résultat |
|---|---|---|
| EVT-MYSQL | EventMySqlTest avec Flyway V2 et retour arrière des données de test | PASS — 5 scénarios, 0 échec, BUILD SUCCESS |

## Cahier des charges

| ID | Priorité | Exigence | État | Vérification ou reste |
|---|---|---|---|---|
| FR-001 | P1 | Catalogue public | PARTIAL | Cycle de publication validé par test HTTP MySQL. Rejouer Angular et Gateway. |
| FR-002 | P1 | Recherche et filtres | PARTIAL | Test combiné texte et ville réussi. Vérifier catégorie, lieu, période et prix. |
| FR-003 | P1 | Fiche événement | PARTIAL | Brouillon et tarif direct masqués. Informations publiques de l’organisateur et stock à vérifier. |
| FR-004 | P1 | Gestion événementielle | PARTIAL | Création, tarifs et publication testés. Clôture, archivage et concurrence à vérifier. |
| FR-005 | P1 | Comptes et profil | DEFERRED | Phase CUSTOMER. |
| FR-006 | P1 | Rôles et permissions | PARTIAL | Accès ORGANIZER testé pour sa liste. Matrice complète à rejouer via Keycloak. |
| FR-007 | P1 | Réservation | DEFERRED | Phase transactionnelle. |
| FR-008 | P1 | Inventaire | DEFERRED | Concurrence et expiration en phase transactionnelle. |
| FR-009 | P2 | Paiement | DEFERRED | Phase transactionnelle. |
| FR-010 | P1 | Confirmation | DEFERRED | Phase transactionnelle. |
| FR-011 | P1 | Billets | DEFERRED | Phase transactionnelle. |
| FR-012 | P2 | Annulation et remboursement | DEFERRED | Phase transactionnelle. |
| FR-013 | P1 | Espace client | DEFERRED | Phase CUSTOMER. |
| FR-014 | P1 | Notifications | DEFERRED | Phase transactionnelle. |
| FR-015 | P1 | Assistant événementiel | DEFERRED | Phase LLM/MCP. |
| FR-016 | P2 | Assistant personnel | DEFERRED | Telegram. |
| FR-017 | P2 | Liaison Telegram | DEFERRED | Telegram. |
| FR-018 | P1 | Limites des actions agentiques | DEFERRED | Phase LLM/MCP. |
| FR-019 | P1 | Échanges Telegram | DEFERRED | Telegram. |
| FR-020 | P1 | Administration et audit | PARTIAL | Mutations référentiels protégées. Traçabilité à vérifier par scénario. |
| FR-021 | P1 | Santé et support | PARTIAL | MySQL et Keycloak démarrés. Pile complète à vérifier. |
| FR-022 | P2 | Langue et accessibilité | PARTIAL | Rejouer les interfaces actives sur mobile et au clavier. |
| FR-023 | P2 | Rapports métier | MISSING | Produire les agrégats depuis Booking et Payment avec périmètre organisateur. |
| FR-024 | P2 | Réinitialisation du contexte | DEFERRED | Phase LLM/MCP. |

Validation de la phase selon les lignes non reportées du tableau : 0 exigence entièrement PASS sur 9. Plusieurs contrôles ciblés passent, dont EVT-HTTP et EVT-MYSQL. Le statut d’une exigence couvre l’ensemble de ses critères.

Builds de la phase 1 : Angular production et empaquetage Maven Event ont terminé avec le code 0. La page Réservations ORGANIZER affiche un état indisponible tant que l’API métier dédiée manque.

Contrôle de démarrage : Event Service écoute sur 127.0.0.1:8082 et GET /api/v1/events a répondu HTTP 200 après validation des deux migrations Flyway. Le document OIDC Keycloak a également répondu HTTP 200 sur 8180. Parcours via Gateway et navigateur à valider pour ce lot.

## Transfert vers la branche officielle

Les commits b36b962 et 6b36e2a ont été repris par avancement rapide. Les 70 fichiers locaux ont été conservés et comparés au snapshot privé aa29ee59182fed71d703c7b071cbb891b1a9e065 avant le changement de branche. Les deux stashes d’origine ont conservé leurs identifiants.

Le suivi des réservations par événement utilise GET /api/v1/bookings/organizer/events/{eventId}. Booking Service vérifie le rôle ORGANIZER, puis demande à Event Service de confirmer la propriété avec le même JWT. Le montant correspond aux seules lignes de l’événement et le résultat ne contient pas l’identité du client. La période, l’export et les statistiques consolidées restent à traiter. Validation de bout en bout à effectuer avec des comptes Keycloak.

### Validation sur la branche officielle

- Maven : BUILD SUCCESS sur Gateway, Config, Event, Booking, MCP, Assistant et Admin. Le test Booking vérifie les refus HTTP 401, 403 et 404, le filtrage par événement et l’absence d’identité client. Les profils MySQL facultatifs étaient exclus de cette exécution.
- Angular : compilation de production réussie après raccordement des réservations. Six tests Chrome Headless réussis sur la branche officielle.
- Les composants Kiro sont conservés dans Git et restent hors des routes actives. Les 22 notes et fichiers d’initialisation locaux restent dans le dossier et dans le snapshot privé. Le script SQL incompatible avec Flyway n’a pas été exécuté.
- Reste : validation navigateur avec Keycloak et Gateway, scénario MySQL interservices pour la nouvelle route, période, export, statistiques consolidées et audit des référentiels.

## Lot 3 — Référentiels de démonstration

Le script infra/mysql/init-data.sql utilise les tables Flyway et la collation utf8mb4_0900_as_cs. Il ajoute les références absentes, conserve les lignes présentes et prévoit 30 brouillons et 90 tarifs si un identifiant organisateur de démonstration vérifié est fourni. Il ne génère aucune réservation ni aucun paiement. Les événements sont à publier via les API métier.

Deux applications successives sur ticket-flow-mysql-1 ont renvoyé les mêmes quantités : 14 catégories au total, 15 lieux de démonstration, 0 événement et 0 tarif de démonstration. L’identifiant organisateur n’a pas été fourni. Les comptes Keycloak et Customer, les brouillons, la publication et les données transactionnelles restent à valider. Prochaine action : lier un compte organisateur de démonstration avec e-mail vérifié à son profil Customer avant l’activation du volet brouillons. Aucun scénario FR complet supplémentaire n’est validé sur les 9 exigences de la phase.

## Lot 5 — Filtres temporels et export

GET /api/v1/bookings/organizer/events/{eventId} accepte createdFrom inclus et createdBefore exclus. Booking applique les mêmes filtres à la liste et à son décompte, après le contrôle de propriété. Les bornes inversées renvoient HTTP 400. L’écran Angular utilise des journées UTC et exporte la page filtrée actuellement affichée, sans identité client. Les valeurs textuelles susceptibles de devenir des formules sont neutralisées dans le CSV.

Test BookingApiTest : 7 tests réussis avant extension des assertions. Le rejeu ciblé a ensuite validé les bornes inversées et une période sans résultats, en plus du périmètre organisateur. Build Angular de production réussi. Reste à vérifier dans un navigateur authentifié le téléchargement, les dates et la pagination sur des réservations réelles, puis à raccorder les statistiques aux services sources. Aucune exigence FR complète supplémentaire n’est déclarée validée.

## Lot 1 — Sondes et dépendances

MySQL, Keycloak, Eureka, Config Server et Event Service ont atteint healthy. La sonde kafka-topics expirait cinq fois à 10 s alors que le broker avait atteint STARTED. compose.yaml espace désormais les sondes de 30 s et accepte une durée de 45 s. Après recréation avec ticket-flow_kafka-data, Docker a déclaré Kafka healthy. Booking a signalé un chargement de coordinateur pendant sa reconnexion. La validation des flux Kafka et de toute la chaîne transactionnelle reste ouverte. Prochaine action : confirmer les routes du Gateway, puis remplacer les images Event et Booking antérieures par les images du code actuel et rejouer les appels authentifiés. Aucun volume supprimé.

## Lot 2 — Contrats des référentiels sur MySQL

EventMySqlTest : 6 scénarios, 0 échec, BUILD SUCCESS. Le scénario ajouté exerce création, modification, relecture et suppression des catégories et lieux non utilisés. Il vérifie le refus HTTP 403 d’un organisateur sur la suppression d’un lieu et la création d’une catégorie. Les tests existants vérifient aussi le refus de supprimer un lieu utilisé, les contraintes MySQL et la non-visibilité des brouillons. Les requêtes MockMvc utilisent des JWT de test et les écritures sont annulées par transaction. Vérification Keycloak, ergonomie de l’interface et audit des opérations restent ouverts. Aucun passage complet d’une exigence FR supplémentaire.

### Statistiques par événement et contrôle navigateur

L’écran Statistiques parcourt les pages Event de l’organisateur puis les pages Booking autorisées pour l’événement sélectionné. Il calcule les places confirmées et en attente, les montants confirmés par devise et le taux de remplissage rapporté aux capacités tarifaires. La date de lecture est affichée. Les montants sont ceux des réservations confirmées, sans preuve de rapprochement comptable avec Payment. Les agrégats tous événements et la vérification navigateur avec un organisateur connecté restent à traiter.

Angular production : code 0. Playwright Chrome à 390 px : PASS pour la recherche par ville avec HTTP 200 via Angular et Gateway, la largeur mobile et les 15 lieux de démonstration servis par le Gateway. Le Gateway a démarré après environ 91 secondes et son catalogue a ensuite répondu HTTP 200. Ces preuves ne couvrent pas les pages authentifiées. La matrice de la phase conserve 0 exigence entièrement PASS sur 9.

## Lot 4 — Tarifs sur les listes de gestion

EventService charge les tarifs en une requête distincte après pagination pour les listes ADMIN et ORGANIZER. Les DTO sont ainsi complets après la fermeture de la transaction. EventControllerTest : 3 scénarios réussis, dont les deux listes privées avec le tarif Standard. Prochaine action : déployer le code actuel et vérifier le parcours avec deux organisateurs Keycloak.

### Reprise — état de la validation

Les images Event et Booking ont été construites. Leur déploiement n’a pas pu être vérifié depuis cette session : le canal Docker Desktop refuse l’accès. La vérification via le navigateur fonctionne. Angular, le catalogue Gateway et le document OIDC répondent HTTP 200. Playwright confirme HTTP 200 pour les listes catégories et lieux et HTTP 401 sans authentification pour les routes ADMIN et réservations ORGANIZER. Ces tests ne couvrent pas les sessions authentifiées. Prochaine action : rétablir l’accès Docker, déployer Event et Booking depuis le dernier code puis rejouer les parcours avec des comptes de démonstration vérifiés. Aucun changement du nombre d’exigences FR entièrement validées.
