# TicketFlow — Plan de finalisation et relais

Ce fichier porte les décisions, les tâches et le prompt de reprise. `PROJECT_STATUS.md` conserve les preuves de validation. `AGENTS.md` contient les règles du dépôt.

## Répartition des rôles

Référence étudiée. `TicketFlow_CdC.pdf`, page 3 pour les acteurs et pages 4 à 6 pour FR-004, FR-005, FR-006, FR-011, FR-013, FR-020 et FR-021. La page 3 place la billetterie physique complète et le matériel de contrôle d’accès hors du périmètre initial. FR-011 exige des billets uniques et une vérification de statut.

| Acteur | Accueil après connexion | Responsabilités et écrans |
| --- | --- | --- |
| Visiteur | Catalogue | Recherche, filtres et fiches des événements publiés |
| CUSTOMER | Événements | Catalogue, réservation, paiement, historique, billets et profil. Navigation dans le header |
| ORGANIZER | Tableau de bord organisateur | Créer et gérer ses événements, leurs tarifs et capacités, publier et clôturer selon les règles, consulter les ventes de ses événements et gérer son profil |
| ADMIN | Tableau de bord administration | Utilisateurs, rôles, catégories, lieux, supervision, audit et consultation globale des événements. Indicateurs issus des API disponibles |
| SUPPORT | Console support (`/support`) | Incidents clients (`/aide` ↔ `/support`) et diagnostic billet lecture seule (e-mail masqué, sans QR brut ni accès financier ni modification de rôles) |
| Agent d’entrée | Contrôle des entrées | À développer. Scanner et confirmer les entrées pour les seuls événements affectés |

**Recommandation.** Conserver la création et la publication dans le rôle ORGANIZER. ADMIN gère les référentiels et supervise. Cela suit le CdC et le contrat existant qui contrôle déjà la propriété des événements. Confier la publication à ADMIN introduirait un circuit de validation à définir et à approuver. Pour une équipe qui tient l’entrée, ajouter ensuite un rôle agent d’entrée affecté par événement. L’organisateur peut assurer ce contrôle sur ses propres événements si le produit retient cette variante.

Les pages et boutons suivent cette matrice. Vérifier aussi les API, y compris les accès directs, les cumuls de rôles Keycloak et les droits de propriété. Une opération client exige le droit métier CUSTOMER. Définir la règle pour les profils multi-rôles avant d’écrire les redirections. Proposition à valider pour les rôles combinés, priorité ADMIN, puis ORGANIZER, puis CUSTOMER, avec accès explicite aux espaces autorisés.

## État de départ

- [x] ADMIN authentifié, annuaire Keycloak de quatre comptes et recherche vérifiés dans Angular.
- [x] Deux ORGANIZER authentifiés, 15 événements chacun et refus d’accès au détail de gestion de l’autre vérifiés.
- [x] Jazz au crépuscule publié, visible dans le catalogue. Parcours CUSTOMER avec paiement VIP simulé confirmé. MySQL confirme le billet et les notifications.
- [ ] Revalider Mes billets dans Angular après correction de l’adresse Docker Customer Service et retour de la découverte Eureka. Le dernier contrôle navigateur a donné HTTP 503 immédiatement après redémarrage. Le QR existe en base.
- [ ] Les statistiques globales ADMIN, le parcours LLM de bout en bout et le contrôle QR dédié restent ouverts. Vérifier le statut précis dans `PROJECT_STATUS.md`.

## Ordre de réalisation proposé

### 1. Navigation par rôle et refonte CUSTOMER

- [x] Revisiter la redirection Keycloak, les gardes Angular et le header. Après connexion, CUSTOMER arrive sur Événements, ADMIN et ORGANIZER sur leur tableau de bord, ENTRY_AGENT sur Contrôle des entrées. Retour vers `/events/:id/checkout` préservé si CUSTOMER. Correction du `customerOnly` erroné sur `/organizer/reservations` et retrait du doublon `billets` dans `app.routes.ts`.
- [x] Faire du catalogue la page principale CUSTOMER. Recherche lisible, filtres accessibles sur mobile, cartes avec date, lieu, prix, état de vente et appel à l’action. (Vérifié visuellement en Chrome desktop/mobile clair & sombre.)
- [x] Déplacer Mes réservations, Mes billets et Profil dans le header CUSTOMER. Page Profil dédiée via Keycloak (`UPDATE_PROFILE`), sans édition de mot de passe.
- [x] Sélecteur de langue à drapeaux (`FR ▾` / `EN ▾`) unifié Angular & Keycloak (visiteurs & connectés), favoris strictement verrouillés par authentification (route `authGuard`, lien/filtre masqués si déconnecté, bouton cœur redirige vers Keycloak), et vraie carte interactive du Maroc bornée (`Leaflet` + `Esri World Topo` + `morocco.geojson` unifié sans ligne interne).
- [x] Conserver le tarif et la quantité jusqu’au paiement. Redirection automatique vers Mes billets après succès, reprise idempotente en échec, liens de suivi si paiement en cours. Contrat `bookings.component` aligné sur `BookingResponse` (`lines[]`, `totalAmount`, `currency`, `PENDING_PAYMENT`/`EXPIRED`/`PAYMENT_FAILED`).
- [x] Liste, fiche, passes de groupe et PDF vertical TicketFlow avec QR officiel du backend (`ticket-pdf.ts`), plus repli sûr `/api/v1/tickets/customer/me/{ticketId}/event-info` si l’événement est clôturé. (Téléchargement PDF réel avec session CUSTOMER à revalider dans le navigateur.)

### 2. Espaces ADMIN et ORGANIZER

- [x] Navigation latérale commune dans sa structure (prune et magenta, surfaces claires, contrastes corrigés sur les boutons `#ffa3dc`/blanc) et repliable sur mobile pour ADMIN et ORGANIZER.
- [x] ADMIN. Tableau de bord enrichi des KPI réels comptes, événements, réservations, places, paiements, revenus et billets via `GET /api/v1/admin/overview` (`booking-service`, `payment-service`, `ticket-service`, `admin-service`). URLs de supervision corrigées dans `SupervisionService` et `compose.yaml`. CRUD catégories/lieux (modales défilantes mobile) et annuaire Keycloak avec rôle `ENTRY_AGENT`. (Contrôle visuel connecté à rejouer.)
- [x] ORGANIZER. Tableau de bord, gestion des événements, réservations (filtres, pagination, export CSV), statistiques métier et contrôle des entrées. Correction des libellés de devise `MAD` → `EUR` et du bouton Annuler du formulaire. (Isolation multi-comptes connectée à rejouer après redéploiement.)
- [x] Liens indisponibles/hors rôle retirés de la navigation ; vérifications backend conservées côté API et Gateway.

### 3. Option de contrôle des entrées

- [x] Affectations du rôle `ENTRY_AGENT` par événement (`event_entry_agents`, `EntryAgentController`, contrôle de propriété côté serveur). L’organisateur propriétaire conserve le contrôle.
- [x] Un billet unique par personne conservé ; QR de groupe distinct et opaque (`ticket_groups`, `GRP-<32 hex>`) référençant les billets de la réservation/événement avec entrées restantes.
- [x] Scan/saisie en lecture seule (`POST /api/v1/entries/lookup`) séparé de la confirmation (`POST /api/v1/entries/validate`). Modes `INDIVIDUAL`, `GROUP_ONE` et `GROUP_ALL` en transaction avec verrou pessimiste, clé d’idempotence et journal d’audit `entry_validations` sans jeton ni code QR en clair dans les logs. Caméra intégrée (`BarcodeDetector`) avec repli saisie manuelle / lecteur QR.
- [x] Tests unitaires `EntryControlServiceTest` (10/10) : lecture seule, billet individuel, annulé, groupe partiel 1+1+3, validation totale 5, mélange groupe/individuel, épuisement, mauvais événement, agent non affecté/client, rejeu idempotent et 8 scans concurrents (5 admis / 3 refusés). (Tests HTTP authentifiés en conditions réelles à rejouer dans le navigateur.)

## Critères de livraison

- Redirections et menus vérifiés avec les comptes de démonstration. Les liens directs hors rôle et hors propriétaire sont refusés par l’API.
- Parcours CUSTOMER observé dans le navigateur, du catalogue au PDF téléchargé, avec paiement simulé, réservation confirmée et notification.
- Tests ciblés et suites existantes exécutés. Indiquer les résultats, les tests ignorés et les blocages. Contrôler ordinateur, mobile, clavier et mouvement réduit.
- Mettre à jour les cases ici et les preuves dans `PROJECT_STATUS.md`. Pour chaque reprise, noter le dernier commit, les fichiers touchés, les commandes, les résultats et la prochaine action.

## Reprise de la refonte

- [x] Accueil par rôle, profil éditable via Keycloak et liens CUSTOMER du header.
- [x] Navigation automatique vers Mes billets après paiement réussi. Détail du billet et PDF vertical avec QR.
- [x] Raccourcis ADMIN vers les référentiels, les utilisateurs, les événements et l’audit.
- [x] Contrôle individuel ORGANIZER par lecteur QR ou saisie, avec confirmation, contrôle de propriété et verrou transactionnel.
- [x] Rôle `ENTRY_AGENT` affecté par événement, caméra intégrée (avec repli saisie), QR de groupe opaque, confirmations partielles/totales idempotentes, journal d’admission et agrégats globaux ADMIN (`overview`).
- [x] Formulaire de création d’événement mobile amélioré (erreurs inline près des champs, suivi sticky de capacité restante), ouverture directe du détail billet/pass, PDF vertical imprimable haute lisibilité, bandeau chiffré des places restantes avant confirmation, rapprochement réservations/paiements sur Dashboard Admin et périmètre strict `ORGANIZER` confirmé.
- [x] 15/15 tests d’intégration MySQL 8.4 rejoués avec succès sur conteneur isolé (`EventMySqlTest` 8/8, `BookingMySqlTest` 7/7), Angular build OK et unitaires 6/6.
- [ ] Vérifier manuellement dans le navigateur les parcours connectés (`admin.demo`, `organizer1.demo`, `organizer2.demo`, `customer.demo`, agent d’entrée), l’impression/scan du PDF vertical, la création d’événement mobile et décider du nettoyage éventuel des deux paiements de test historiques `PAY-TEST-001` / `PAY-TEST-002` (écart `+150,00 EUR` détecté par le rapprochement).
- [x] Parcours LLM / MCP : `mcp-server` et `ai-assistant-service` sont intégrés dans `compose.yaml`, `healthy`, et branchés sur **Ollama local (`llama3.2`)** via `http://host.docker.internal:11434/api/chat` avec couche RAG catalogue + base de connaissances FR.
- [x] Acteur **`SUPPORT`** implémenté et validé **E2E** avec vrais jetons Keycloak JWT (`support.demo`, `/aide` → `/support` → `RESOLVED`, lookup billet e-mail masqué sans QR brut ni prix, `403/403` sur `/admin/**`).
- [x] **Gmail SMTP réel** configuré dans `.env` (non commité) et envoi confirmé (`235 2.7.0 Accepted`, `250 2.0.0 OK` gsmtp) vers `simo.horrovlog2004@gmail.com`.
- [x] **Assistant IA hybride RAG + Ollama `llama3.2`** corrigé (limite `size` MCP + timeout async `75 s`) et vérifié **3/3 en direct** via Gateway.
- [x] **Thème Keycloak personnalisé `ticketflow` (FR/EN)** : pages connexion, inscription, mot de passe oublié, changement de mot de passe, profil et e-mails HTML harmonisés avec l’application, `smtpServer` configuré sur le realm live, vérifiés visuellement desktop & mobile.
- [x] **Pages publiques & légales** : `/a-propos`, `/contact`, `/conditions`, `/confidentialite` reliées depuis les footers Angular et Keycloak + bouton « Changer mon mot de passe » dans `/compte`.
- [x] **Packs 1, 2 & 3 (fonctionnalités SaaS complètes)** : Flyway `V7__pro_features.sql` (7 tables), `ProFeaturesController` (`/api/v1/pro/**`), `BroadcastController` Gmail (`/api/v1/notifications/broadcast`), 10 nouvelles pages Angular (`/carte`, `/favoris`, `/organisateurs/:id`, `/billets/:id/transfert`, `/compte/securite`, `/organizer/promos`, `/organizer/annonces`, `/organizer/participants`, `/organizer/live`, `/administration/moderation`), promo/add-ons `/checkout`, avis/waitlist `/events/:id`, bascule `FR / EN`, manifest PWA et spec Playwright (`e2e/ticketflow.spec.ts`). Vérifiés : Maven 34/34, Docker 16/16 `healthy`, probes `200`/`401`, Chrome Headless `0` erreur console, `ng build` OK et `ChromeHeadless` 6/6.
- [x] **Multi-devises temps réel (`EUR / MAD / USD`), Checkout Stripe-ready, badge `Favoris` & audit E2E visuel complet** : `CurrencyService` (`open.er-api.com` + cache/fallback), sélecteur devise global, checkout Stripe-ready (`CREDIT_CARD` / `DEBIT_CARD` / `PAYPAL` / `BANK_TRANSFER`), correction bug `503` sur `/api/v1/admin/overview` (`lb://admin-service` → `http://admin-service:8092`), audit Chrome multi-rôles + matrice RBAC `403`/`200` validés, comptes temporaires nettoyés.
- [ ] Décider si les deux paiements historiques `PAY-TEST-001` / `PAY-TEST-002` doivent être supprimés (laissés intacts par prudence).

## Prompt à donner à Antigravity

### Mission

Tu reprends le travail directement sur mon PC Windows, dans mon dossier de travail local. Utilise les modifications présentes sur cette machine, y compris le travail non commité et les données Docker locales. Le dépôt, la session et la machine de mon binôme sont hors du périmètre. La reprise ne nécessite aucun transfert de code.

Reprends TicketFlow dans `C:\Users\Mohamd Amine\Desktop\Ticket-flow`, sur la branche locale `feature/nihmatouallah-mohamed-amine`. Finalise la refonte et les fonctionnalités restantes dans le code. Analyse, modifie, exécute et teste par lots. Commence directement après une lecture ciblée et traite les tâches indépendantes si un accès est bloqué. SUPPORT est reporté. Telegram reste hors de cette reprise. Préserve le LLM et MCP et vérifie leur fonctionnement si la configuration locale est disponible.

### Reprise du projet

1. Lis `AGENTS.md`, `PROJECT_STATUS.md`, le présent plan et le cahier des charges `C:\Users\Mohamd Amine\Downloads\TicketFlow_CdC.pdf`. Compare les responsabilités et les exigences fonctionnelles au code actuel. Prends les dernières preuves de `PROJECT_STATUS.md` comme référence lorsque des notes antérieures décrivent un état transitoire.
2. Vérifie `git status --short --branch`, le dernier commit et les diffs ciblés, y compris les changements indexés. Le dernier commit constaté avant la refonte locale était `30d82c7`. Repars de l’état local réel, qui contient aussi du travail non commité.
3. Le demandeur a déjà testé l’application manuellement. Garde ce constat et les résultats documentés. Ne déduis aucun résultat précis d’un test manuel non décrit. Rejoue d’abord les parcours affectés par tes changements et les validations encore ouvertes.
4. Le socle implémenté comprend les accueils par rôle, le profil éditable via Keycloak, la redirection après paiement vers Mes billets, un PDF vertical, les raccourcis ADMIN et la validation individuelle ORGANIZER protégée par JWT, propriété de l’événement et verrou transactionnel. Ont été constatés avant reprise. Build Angular réussi, Angular 6/6, Ticket Service 18/18, test du PDF avec image embarquée, Ticket Service redéployé et healthy, refus HTTP 401 de validation anonyme en direct et via Gateway, catalogue affichant Normal, VIP et VVIP, et retour Keycloak avec PKCE S256 conservant la réservation. Ces résultats sont les points de départ, pas la validation des changements futurs.

### Répartition des rôles et règles d’accès

| Rôle | Accueil | Responsabilités |
| --- | --- | --- |
| Visiteur | Catalogue | Rechercher et consulter les événements publics. À la connexion, retrouver la sélection autorisée. |
| CUSTOMER | Événements | Rechercher, choisir un tarif, réserver, payer, consulter ses réservations, ses billets, ses notifications et son profil. |
| ORGANIZER | Tableau de bord organisateur | Créer, éditer, publier et gérer ses propres événements et tarifs selon le cahier des charges. Suivre ses ventes, réservations et entrées. |
| ADMIN | Tableau de bord administration | Gérer utilisateurs, rôles, catégories et lieux. Superviser globalement les événements, les statistiques et l’audit. |
| Agent d’entrée | Contrôle des entrées | Consulter les billets et valider les entrées des seuls événements auxquels il est affecté. |

Conserve la responsabilité de création et de publication chez ORGANIZER. Vérifie dans le cahier des charges les exceptions de gestion ADMIN avant de rendre une action globale accessible. L’organisateur sélectionne un lieu et une catégorie existants. Il gère les types de billets Normal, VIP, VVIP et autres, avec prix, périodes de vente, quantités et disponibilités indépendants. Les catégories d’événements et les types de billets sont deux référentiels distincts dans l’interface et dans les validations.

Réserve les parcours d’achat et les billets personnels à CUSTOMER. Applique les permissions à la fois dans Angular et dans les API. Contrôle les accès directs et les identifiants d’une autre personne ou d’un autre organisateur. Vérifie les rôles hérités et leur priorité actuelle ADMIN, puis ORGANIZER, puis CUSTOMER. Intègre le rôle d’entrée pour qu’un agent ne reçoive que les droits de son affectation. Résous les identités Keycloak et les profils métier via leurs identifiants réels.

### Lot 1 — Design et parcours CUSTOMER

- Garde l’identité TicketFlow prune et magenta. Travaille les contrastes, la typographie, les espacements, la lisibilité, la hiérarchie des actions et les illustrations utiles. Fais une interface sobre et chaleureuse. Harmonise les composants existants et retire les liens vides et les compteurs fictifs. Vérifie les écrans sur ordinateur et mobile, au clavier et avec préférence de mouvement réduit.
- Fais du catalogue le point de départ après connexion CUSTOMER. Donne la priorité à la recherche, aux filtres et aux cartes contenant titre, date, lieu, prix et disponibilité réellement fournis par les API. Utilise une navigation de header claire pour Événements, Réservations, Billets et Profil. Vérifie les états de chargement, aucun résultat et erreur.
- Fais du profil une page dédiée à chaque utilisateur. Permets l’édition des informations via le parcours Keycloak déjà intégré ou un contrat métier autorisé. La photo est facultative. Garde l’édition du mot de passe hors de cette page. Le header et les menus de rôle portent les liens vers les autres pages.
- Préserve le tarif et la quantité jusqu’au paiement. Après succès, ouvre Mes billets automatiquement. En cas d’émission différée, affiche l’état et permets l’actualisation sans créer de seconde réservation ni de second paiement. Montre les erreurs de paiement et de stock avec une reprise conforme aux règles existantes.
- Termine la liste, la fiche et le téléchargement d’un billet personnel. Le fichier est un PDF vertical TicketFlow contenant le titre, la date, l’heure, le lieu, le tarif, la référence et le QR officiel généré par le backend. Prévois un rendu lisible sur écran et imprimé, des titres longs et un QR scannable. Si les informations d’un événement clôturé ne sont plus accessibles depuis le catalogue, utilise un contrat sûr lié au billet et à son propriétaire. Évite tout lien de téléchargement direct de l’image du QR.

### Lot 2 — Espaces ADMIN et ORGANIZER

- Reprends la structure des deux espaces professionnels. Utilise une navigation latérale cohérente, repliable sur mobile, avec indication de la page active. Garde uniquement les destinations et les actions utiles au rôle.
- ADMIN. Fais du tableau de bord le point d’entrée. Mets en avant les compteurs réels d’utilisateurs et d’événements, les raccourcis vers les référentiels, les utilisateurs, la supervision et l’audit. Complète les indicateurs globaux de réservation, de vente et de revenus avec les données métier et les statuts de paiement pertinents. Vérifie les CRUD catégories et lieux, l’annuaire Keycloak, les erreurs, les permissions et la traçabilité. Examine les anomalies déjà signalées sur le chargement des utilisateurs et le formulaire de lieu, y compris l’accessibilité des boutons de la modale sur petit écran.
- ORGANIZER. Fais remonter les événements du compte, leur état, les actions permises, les réservations, les ventes et le contrôle des entrées. Vérifie le chargement des catégories et lieux dans le formulaire. Les capacités des tarifs doivent rester cohérentes avec le lieu, les stocks et les ventes. Applique les règles de publication, modification, clôture, annulation et archivage. Termine les filtres, la pagination et l’export des réservations. Rapproche les chiffres affichés des commandes et des paiements effectivement enregistrés. Vérifie l’isolation avec deux comptes.

### Lot 3 — Contrôle des entrées individuel et de groupe

- Réutilise un billet par personne et les QR individuels existants. Ajoute un QR de groupe distinct et opaque, lié aux billets émis de la réservation et à leur événement, pour permettre de présenter un seul code à l’entrée. Les passages issus du groupe et des QR individuels doivent consommer le même droit par personne.
- Ajoute un rôle d’agent d’entrée et une affectation explicite par événement. Définis le droit de gérer ces affectations avec la même règle de propriété. Vérifie l’affectation côté serveur à chaque consultation et validation. Conserve le contrôle des entrées pour l’organisateur propriétaire. Restreins les données exposées à l’agent aux seules informations utiles à l’admission.
- Sépare lecture et confirmation. Scanner ou saisir le code affiche la validité, l’événement et les places restantes. Le scan ne consomme aucune entrée. Prévois caméra si disponible et autorisée, lecteur QR et saisie manuelle.
- Billet individuel. Un clic valide au plus une entrée. Un billet déjà utilisé, annulé, invalide ou hors du périmètre de l’agent est refusé.
- Groupe. Pour cinq places, les passages peuvent se faire 1 + 1 + 3, ou 5 en une fois. Propose les actions « Valider une entrée » et « Valider toutes les entrées restantes », avec le nombre affiché. La validation s’effectue dans une transaction avec verrouillage, traitement des requêtes concurrentes et idempotence au rejeu. Une fois les cinq places consommées, toute nouvelle validation est refusée. Trace l’événement, l’agent et le nombre de passages, sans exposer le jeton ni le code QR dans les journaux.
- Couvre par des tests le billet individuel, le groupe partiellement arrivé, l’épuisement des places, la validation complète, le mélange groupe et individuel, l’annulation, le mauvais événement, l’agent non affecté, les scans simultanés et la répétition d’une requête.

### Exécution, validation et livraison

- Travaille dans le répertoire et la branche imposés. Réutilise Angular, Keycloak, les microservices et `compose.yaml`. Préserve le code indexé et non indexé, les stashs, les utilisateurs, les données et les volumes. Aucune suppression destructive, aucun reset, clone ou worktree supplémentaire, aucune modification de main, aucun push sans autorisation. Évite l’indexation globale et examine les diffs avant chaque commit éventuel.
- Garde les secrets hors du chat, des logs, de Git et de la documentation. Les comptes de démonstration sont `admin.demo`, `organizer1.demo`, `organizer2.demo` et `customer.demo`. Vérifie les comptes réellement disponibles et demande une connexion locale uniquement si elle est indispensable. Utilise les données métier réelles de démonstration et le simulateur de paiement prévu. Préserve JWT, PKCE, les contrôles de rôle, la propriété, les protections de stock et la cohérence transactionnelle.
- Lance les tests Angular, Maven et d’intégration concernés. Reconstruis et redéploie uniquement les services modifiés, puis vérifie leur santé et leurs routes via le Gateway. N’annonce un résultat qu’après observation.
- Dans Angular sur `http://127.0.0.1:4200`, vérifie le parcours ADMIN qui gère catégorie et lieu, ORGANIZER qui crée puis publie un événement avec plusieurs tarifs, CUSTOMER qui réserve et paie, obtient automatiquement son billet PDF et reçoit sa notification, puis ORGANIZER ou agent affecté qui valide l’entrée une seule fois par personne. Vérifie aussi les cas d’accès interdit, le deuxième organisateur, les erreurs de paiement et de stock, les formulaires, les boutons, les états responsive et les erreurs console/HTTP. Réutilise les données de démonstration existantes quand elles conviennent.
- Après chaque lot, actualise les cases de `PLAN_FINALISATION.md` et les preuves dans `PROJECT_STATUS.md` avec les fichiers, commandes utiles, résultats réels, tests échoués ou ignorés, blocages et prochaine action exacte. Aucun rapport parallèle. Si tu dois transmettre la suite, consigne un point de reprise utilisable par un autre agent.
- Livre un bilan concis des fonctionnalités réellement validées, des commandes de démarrage et des points restant ouverts. Signale toute authentification ou décision métier indispensable. Termine les tâches indépendantes avant de demander cette intervention.

## Prompt Antigravity — Agent d’entrée et refonte visuelle

Reprends TicketFlow sur mon propre PC Windows dans `C:\Users\Mohamd Amine\Desktop\Ticket-flow`, branche `feature/nihmatouallah-mohamed-amine`. Lis `AGENTS.md`, `PROJECT_STATUS.md`, ce plan et `C:\Users\Mohamd Amine\Downloads\TicketFlow_CdC.pdf`. Vérifie les changements locaux, y compris les fichiers non suivis. Le suivi indique que `ENTRY_AGENT`, les affectations par événement, le QR de groupe et les confirmations partielles existent déjà. Vérifie leur fonctionnement réel, corrige les défauts et complète les parcours. Garde les données, les volumes et les modifications en cours. Utilise `compose.yaml`. Aucun autre dossier de travail, branche, clone, worktree ou push sans autorisation. SUPPORT est reporté et Telegram reste hors de ce lot.

### 1. Donner à l’Agent d’entrée son propre espace

- Réutilise un seul rôle Keycloak `ENTRY_AGENT`, visible sous le nom **Agent d’entrée**. Prévois un accueil direct sur `/controle-entrees` avec la sélection des événements affectés, le scan et le résultat de la dernière tentative. L’agent ne voit que les informations nécessaires à l’admission. Ses accès ne couvrent ni la gestion de la billetterie, ni les revenus, ni les profils clients.
- ADMIN gère les comptes et l’attribution du rôle. Dans chaque événement qu’il possède, ORGANIZER peut affecter ou retirer un agent éligible dans son interface. Présente les agents déjà affectés et limite la recherche de candidats aux comptes éligibles via le contrat existant. ORGANIZER ne modifie pas les rôles Keycloak. Un même agent peut être affecté à plusieurs événements. Une affectation ne donne accès qu’à l’événement concerné et un retrait prend effet dès la requête suivante.
- Vérifie côté serveur le rôle, l’affectation ou la propriété selon l’action, tant pour la consultation que pour la confirmation et l’administration des affectations. Teste les accès directs avec deux organisateurs distincts, un agent affecté, puis le même agent après retrait. Conserve le contrôle de ses propres événements par l’organisateur.
- Propose le scan caméra avec demande de permission, ainsi que la saisie manuelle et le lecteur QR externe. Le scan affiche le résultat et les actions possibles. Il ne valide aucune entrée à lui seul, même si le lecteur envoie la touche Entrée.

### 2. Rendre la validation des billets de groupe évidente

- Affiche le nom de l’événement, le statut et les entrées disponibles, par exemple **3 places restantes sur 3**. Propose **Valider 1 entrée** et **Valider les 3 entrées restantes**, puis actualise le compteur à partir de la réponse du serveur. Garde des boutons faciles à utiliser d’une main sur téléphone et un état clair pour déjà utilisé, annulé, épuisé, invalide ou hors périmètre.
- Billet individuel. Une confirmation réussie consomme une seule entrée. Pass de trois places. Teste trois arrivées séparées, les trois en un clic et une arrivée suivie des deux restantes. Après épuisement, toute nouvelle admission est refusée.
- Réutilise les billets émis par personne et le QR de groupe opaque. Une validation par QR individuel et une validation par pass consomment les mêmes places. Préserve l’atomicité, le verrouillage, l’idempotence en cas de rejeu et l’audit. Vérifie un double-clic, un rejeu après coupure réseau et deux terminaux concurrents. Le total admis ne dépasse jamais le total payé. Garde les jetons et le contenu des QR hors des journaux.

### 3. Refaire le design à partir de références internationales

- Fais un benchmark court et documenté de sites publics actuels de billetterie et de gestion d’événements dans plusieurs marchés. Commence, selon disponibilité, par Eventbrite, DICE, Ticketmaster, Fever et Humanitix, puis examine une interface organisateur ou de contrôle d’accès accessible publiquement. Consulte leurs pages officielles et indique les liens de quelques références réellement vues. Analyse la recherche, la fiche événement, la sélection des tarifs, l’achat, les billets, les tableaux de bord et le contrôle à l’entrée. Si un écran est privé, limite les conclusions au contenu public observable.
- Crée une interface originale TicketFlow à partir des conventions qui rendent ces produits familiers. Préserve le prune et le magenta comme accents, avec surfaces lisibles, typographie soignée, rythme cohérent, images d’événements pertinentes et contraste suffisant. Utilise les références pour guider les interactions et la hiérarchie. Conserve une identité visuelle propre à TicketFlow et utilise des images autorisées.
- **CUSTOMER**. Catalogue et recherche en premier, filtres visibles sur mobile, fiches avec date, lieu et tarif lisibles, achat en étapes claires, redirection automatique vers le détail après paiement réussi, billets individuels et de groupe avec PDF vertical scannable. Les liens Réservations et Billets restent dans le header. Le profil reste dédié aux informations personnelles.
- **ADMIN et ORGANIZER**. Navigation latérale repliable, page active identifiable, tableaux lisibles sur mobile, filtres et actions groupés par usage, indicateurs alimentés par les API réelles. Rends le formulaire événement facile à parcourir avec les erreurs près des champs, les périodes de vente et la capacité restante clairement visibles. Priorise ensuite les pages les plus utilisées et harmonise les autres avec les mêmes composants.
- **AGENT D’ENTRÉE**. Écran pensé pour un téléphone tenu d’une main et une file d’attente. Caméra ou saisie faciles à trouver, résultat lisible en un regard, compteur dominant, confirmation explicite et possibilité de passer rapidement au billet suivant. Utilise du texte et des icônes avec les couleurs de statut.
- Travaille par écrans et composants Angular existants. Soigne les états chargement, vide, erreur, succès et accès refusé. Vérifie les petits écrans, le clavier, le focus, la lisibilité et le mouvement réduit. Garde les actions liées aux permissions, les API réelles et les données de démonstration existantes.

### 4. Exécuter, tester et consigner les preuves

- [x] Benchmark court documenté dans `PROJECT_STATUS.md` (Eventbrite / Eventbrite Organizer, DICE, Fever, Ticketmaster, Humanitix for Hosts).
- [x] Libellés français « Agent d’entrée » (`admin/users`, `account`), affectation/retrait dans `organizer/event-detail`, écran mobile une main sur `/controle-entrees` avec « Dernière tentative » et « Billet suivant → ».
- [x] Refonte visuelle appliquée sur `styles.scss`, `home`, `event-list`, `event-search`, `event-detail`, `checkout`, `account` et `admin-users`.
- [x] Passe éditoriale sobre et isolation `ENTRY_AGENT` : surfaces plates à bordures fines (`#1b1120` / `#861b5a` / `#f9f7f8`), icônes SVG monochromes sans emojis dans `admin-layout`, `organizer-layout`, `organizer/event-list`, `organizer-dashboard`, `admin-dashboard` et `entry.component.ts` ; saisie par code prioritaire avec caméra optionnelle ; garde `entryAgentOnlyRedirect` et masquage `Événements` / footer / chatbot pour `ENTRY_AGENT` (`ng build` OK `428,32 kB`, `ChromeHeadless` **6/6**). Validation d’entrée confirmée fonctionnelle manuellement par le demandeur.
- [x] Sauvegarde Git propre poussée sur `origin/feature/nihmatouallah-mohamed-amine` (commit `85c4215`, sans les anciens fichiers indexés contenant des mots de passe).
- [x] Lot final implémenté et testé : e-mails HTML (`notification-service`), API `GET /api/v1/notifications/me` + **cloche de notifications header**, export calendrier **`.ics`** & partage de lien, compteur **Jour J** + son optionnel (`/controle-entrees`), graphiques proportionnels (`ADMIN`/`ORGANIZER`), activation `mcp-server` + `ai-assistant-service` dans `compose.yaml` (Gemini + FAQ/MCP sans clé) + liens cliquables chatbot. Tests verts : `gateway-api` OK, `ticket-service` **31/31**, `notification-service` **2/2**, `mcp-server` **7/7**, `ai-assistant-service` **4/4**, Angular `ng build` OK (`447,48 kB`) + `ChromeHeadless` **6/6**.
- [x] Relancer Docker Compose avec rebuild des services modifiés (`notification-service`, `ticket-service`, `gateway`, `mcp-server`, `ai-assistant-service`) : **16/16 conteneurs actifs**, `mcp-server`, `ai-assistant-service`, `notification-service` `UP`/`healthy`, routes Gateway `200`/`401` vérifiées en live ; ajout de la duplication d’événement en 1 clic, de l’export CSV des admissions et du filtre `Prix max (€)` (`ng build` OK `449,60 kB`, `ChromeHeadless` **6/6**).
- [x] Vérification visuelle réelle Chrome Headless CDP (`1440×1000` + `390×844` + mode sombre + Keycloak PKCE S256) : `0` erreur console/HTTP, `0` débordement mobile, rate limiting Gateway vérifié en live (`6 × 429`), 5 défauts visuels corrigés (mode sombre `--heading-color`, bouton thème header, image éditoriale `4:3`, titre `/evenements`, doublon `Prix max (€)`), `ng build` OK (`450,13 kB`), `ChromeHeadless` **6/6**.
- [ ] Tester manuellement avec comptes connectés sur `http://127.0.0.1:4200` (Mailpit `:8025` après nouvelle commande, cloche header `CUSTOMER`, PDF billet/reçu, compteur Jour J `/controle-entrees`, duplication d’événement, chatbot ↔ MCP connecté) et décider du nettoyage éventuel de `PAY-TEST-001` / `PAY-TEST-002`.
- [x] Tests rejoués : Angular `ng build` OK + `ChromeHeadless` **6/6**, `EntryControlServiceTest` **13/13** (incluant pass 3 places `1+1+1`, `3`, `1+2`), 15/15 IT MySQL 8.4 déjà validés sur le backend inchangé.
- [ ] Tester manuellement dans le navigateur sur `http://127.0.0.1:4200` le parcours **ADMIN → ORGANIZER → CUSTOMER → AGENT D’ENTRÉE** (caméra réelle, PDF imprimé, retrait d’affectation, accessibilité mobile/clavier). (Sous-agent navigateur `flash` arrêté sur quota `429`.)

