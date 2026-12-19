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

### Reprise depuis d594f26

Docker CLI est présent, mais le processus Codex reçoit Access denied à l’ouverture de npipe:////./pipe/dockerDesktopLinuxEngine. Le Gateway local sur 8080 ne répondait pas lors du contrôle. Depuis un PowerShell disposant déjà de l’accès Docker, démarrer Docker Desktop puis exécuter dans Ticket-flow :

```powershell
docker version
$env:MYSQL_PORT = '3307'
docker compose -f compose.yaml up -d --no-build event-service booking-service customer-service gateway
docker compose -f compose.yaml ps
curl.exe --fail --max-time 20 http://127.0.0.1:8080/api/v1/events
```

infra/mysql/init-data.sql accepte désormais un second identifiant de profil métier vérifié et répartit les 30 nouveaux brouillons en deux groupes de 15. Les noms existants restent inchangés et les références restent préservées. Le rapport SQL compte les brouillons par organisateur. Diff Git vérifié. Les nouvelles branches SQL et le déploiement restent à tester sur MySQL et Docker. Aucun compte, événement ou réservation n’a été créé à cette reprise. Prochaine action : lancer la pile, identifier deux profils de démonstration vérifiés et vérifier l’initialisation sur MySQL avant les parcours authentifiés.

### Pile active et cohérence des manifestes

La pile décrite par l’opérateur correspond à compose.yaml pour Kafka KRaft 4.1.1, Customer sur 8084 et le volume mysql-data. docker-compose.yml utilise Kafka avec ZooKeeper, Customer sur 8081 et un volume mysql_data distinct. Ne pas alterner les deux manifestes pour cette pile. Les deux commandes config --quiet passent. compose.yaml transmet désormais à Booking l’émetteur et l’URL JWKS de Keycloak ainsi que l’adresse Customer sur 8084. Le chemin JWKS par défaut de Booking dans son conteneur pointait auparavant sur son propre localhost. La validation JWT reste active. L’application et la validation authentifiée de ce changement sont en attente.

Depuis la session, le moteur Docker refuse toujours l’ouverture du canal nommé. Le Gateway répond HTTP 200 pour health, événements, catégories et lieux, et HTTP 401 pour les requêtes anonymes ADMIN et réservations ORGANIZER. Le Gateway retourne 16 catégories, 25 lieux dont les 15 de démonstration, et 2 événements publiés. Ces comptes sont des réponses API et ne prouvent pas les quantités de brouillons MySQL. Aucun enregistrement modifié lors du contrôle.

Prochaine action : comparer les identifiants des images des conteneurs à ceux des images locales depuis le PowerShell de l’opérateur. Confirmer la provenance du build Event, puis appliquer uniquement les mises à jour nécessaires. Rejouer ensuite les tests authentifiés et exécuter le script SQL avec deux identifiants métier vérifiés. Aucune validation FR complète ajoutée.

### Préparation des événements et contrôle pendant le redéploiement

Le script de démonstration donne aux 30 nouveaux brouillons des titres distincts, des descriptions localisées, des images Angular existantes et une capacité compatible avec les trois tarifs. Il reconnaît aussi les anciens titres de démonstration pour éviter les doublons lors d’une reprise. Les écritures restent conditionnées aux identifiants métier vérifiés. Le diff Git passe. Le script modifié reste à exécuter dans MySQL et aucune publication n’a été déclenchée.

Au premier contrôle, Gateway (8080), Event (8082), Customer (8084), OIDC Keycloak (8180) et Angular (4200) répondent HTTP 200. Booking (8083) ferme la connexion sans réponse HTTP. L’accès au canal Docker reste refusé, ce qui empêche de confirmer les identifiants des images depuis la session. Étape suivante : obtenir la confirmation du redéploiement et vérifier le rôle et l’identité métier des comptes de test avant initialisation, publication et tests navigateur.

Le catalogue public a retourné deux résidus probables des tests, les événements 1 et 2, dont les titres suivent le motif Event-UUID des tests. Aucune suppression. Les trois images de démonstration référencées ont répondu HTTP 200 sur Angular.

## Reprise de la finalisation globale

Le redéploiement Event et Booking est signalé par l’opérateur. Vérification HTTP locale : Gateway 8080, Event 8082, Booking 8083, Customer 8084, Payment 8085, Ticket 8086, Notification 8087, OIDC 8180 et Angular 4200 répondent 200 à leurs sondes. Catégories et lieux via Gateway répondent 200. Les routes privées sondées (Booking ORGANIZER, tickets, paiements, admin et assistant) renvoient 401 sans jeton. Cela vérifie le refus anonyme, sans preuve de routage de tous les services concernés. Admin 8092 et Assistant 8091 n’ont pas répondu depuis l’hôte. Aucune configuration LLM locale détectée. L’API Docker reste inaccessible par canal nommé depuis Codex.

L’écran de gestion organisateur propose l’annulation uniquement sur DRAFT et PUBLISHED, conformément à Event.cancel. Le catalogue de démonstration n’a pas été chargé dans cette reprise. Pour continuer : identifier deux comptes ORGANIZER et leur profil métier vérifié, un ADMIN et un CUSTOMER, vérifier les routes privées avec leurs JWT puis charger et publier les brouillons. Les parcours transactionnels, le rapprochement Payment, l’audit et le test assistant réel restent ouverts. Telegram est différé. Aucun changement du nombre d’exigences entièrement validées.

Build Angular de production après correction du bouton Annuler : code 0.

### Comptes Keycloak de démonstration

Le client de service configuré dans .env reçoit HTTP 401 lors de la tentative de vérification administrative. Le fichier de realm versionné configure le client Angular public OIDC et ne déclare aucun utilisateur. Les comptes du realm actif restent à identifier via un accès administratif.

infra/initialize-demo-accounts.ps1 cible le realm local ticketflow. Il recherche admin.demo, organizer1.demo, organizer2.demo et customer.demo, crée les absents, attribue les rôles nécessaires aux comptes synthétiques reconnus et indique l’activation et la vérification d’e-mail. Les comptes avec une autre adresse ou désactivés sont préservés. Un rerun ne réinitialise pas les mots de passe. Avec -LinkCustomerProfiles, le script utilise un jeton ADMIN du realm ticketflow saisi de façon masquée pour retrouver ou créer les profils manquants via le Gateway, puis affiche uniquement leurs identifiants métier et états. Aucun mot de passe ou jeton ne figure dans la sortie prévue.

Validation réalisée : analyse syntaxique sous Windows PowerShell 5.1, diff Git. L’exécution administrative reste à faire. Prochaine action : exécuter le script, vérifier deux CustomerId organisateur distincts et actifs, puis charger les données de démonstration et publier via les API métier. Aucun compte ni enregistrement créé dans cette reprise.
