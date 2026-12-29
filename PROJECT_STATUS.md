# TicketFlow — État de validation

Branche locale `feature/nihmatouallah-mohamed-amine`. Sauvegarde propre poussée sur `origin/feature/nihmatouallah-mohamed-amine` : commit **`85c4215`** (105 fichiers applicatifs, **sans** les anciens fichiers indexés contenant des mots de passe de démo). Pile de référence `compose.yaml`.

## Lot Conteneurisation complète du front-end Angular (Docker + Nginx reverse-proxy)

- **Image multi-stage légère (`77,1 MB`)** :
  - [Dockerfile](ticketflow-frontend/Dockerfile) : build production Angular (`node:20-alpine`, `fileReplacements` vers `environment.prod.ts` ajouté dans [angular.json](ticketflow-frontend/angular.json)) puis runtime `nginx:1.27-alpine`.
  - [nginx.conf](ticketflow-frontend/nginx.conf) : compression gzip, cache long sur les bundles hashés, revalidation `no-cache` sur `html` / `webmanifest` / `geojson`, fallback SPA (`try_files $uri $uri/ /index.html`), healthcheck `/healthz`, et reverse-proxy `/api/` vers `http://gateway:8080` via DNS interne Docker (`resolver 127.0.0.11 valid=30s`) et variable upstream (zéro CORS, démarrage immédiat même si `gateway` redémarre).
  - [.dockerignore](ticketflow-frontend/.dockerignore) ajouté (contexte de build réduit à ~14 kB).
- **Intégration `compose.yaml`** :
  - Nouveau service `frontend` exposé sur `127.0.0.1:${FRONTEND_PORT:-4200}:80`, dépendant de `gateway` (`healthy`) et `keycloak` (`healthy`).
  - Lancement complet de toute l’application (back-end + Keycloak + MySQL + Kafka + IA + front-end) en une seule commande : `docker compose -f compose.yaml up -d`.
- **Vérification réelle** :
  - **17/17 conteneurs actifs et `healthy`** (`ticket-flow-frontend-1` inclus).
  - Probes HTTP : `healthz=200`, `home=200`, `spa=200` (`/agenda`), `geo=200` (`/assets/morocco.geojson`), `api_events=200`, `api_cats=200`.
  - Chrome Headless CDP sur `http://127.0.0.1:4200` (conteneur Nginx) : **`apiHosts: ["http://127.0.0.1:4200"]`** (same-origin), `eventsCount: 9`, `agendaDots: 9`, `mapGeoPaths: 1`, **`0` erreur console / HTTP**. Captures `docker-events.png` et `docker-agenda.png` vérifiées visuellement.

## Lot Planning coloré (`/agenda`), Badges stock limité / réservé, Correctifs concurrence JWT & Cloche mode sombre

- **Différenciation visuelle par couleur cohérente dans `/agenda`, `/evenements` et `/favoris`** :
  - **Publié** : vin `#861b5a` (`Publié`).
  - **♥ Favori** *(affiché uniquement si connecté)* : rose-rouge `#e11d48` (bordure de cellule, pastille `♥`, bouton cœur actif, bordure gauche dans la timeline et dans `/favoris` avec lien `Voir dans l’agenda →`).
  - **✓ Réservé / Payé** *(client connecté)* : vert émeraude `#047857` (alimenté par la fusion `bookingService.getMyBookings()` + `ticketService.getMyTickets()`, avec lien direct `Voir mon billet →`).
  - **En attente de paiement** : bleu `#1d4ed8` (si réservation `PENDING_PAYMENT`).
  - **⚠ Stock limité / proche rupture** : ambre `#b45309` (alimenté en direct par `GET /api/v1/inventory/events/{id}` quand connecté, avec repli sûr sur les quantités tarifaires `<= 15`, ou rouge `#991b1b` **`Complet`** si `0` place restante).
  - Barre de **légende interactive / filtres** dans `/agenda` (`Tous`, `Publié`, `♥ Favori`, `✓ Réservé / Payé`, `En attente`, `Stock limité`, `Complet`) + infobulle titre complet sur chaque pastille calendrier + bouton favori `♡ / ♥` dans la timeline (verrouillé par authentification).
  - Cartes `/evenements` synchronisées : bordures sémantiques, badges `✓ Réservé`, `⚠ Plus que X place(s)`, `Complet` et filtres rapides `⚠ Stock limité` / `✓ Réservés`.
- **3 vrais bugs découverts et corrigés pendant l’audit navigateur réel** :
  1. **Concurrence `updateToken()` Keycloak (`401` ponctuels juste après connexion)** : déduplication de `refreshInFlight` dans [auth.service.ts](ticketflow-frontend/src/app/auth/auth.service.ts) pour éviter que plusieurs appels simultanés fassent échouer le rafraîchissement du jeton.
  2. **Catalogue public protégé inutilement par `Authorization`** : [auth.interceptor.ts](ticketflow-frontend/src/app/auth/auth.interceptor.ts) n’envoie plus de `Bearer` sur les `GET` strictement publics (`/api/v1/events`, `/api/v1/events/{id}`, `/api/v1/categories`, `/api/v1/venues`, `/api/v1/pro/reviews/event/{id}`) → **100 % des `401` éliminés** (65+ appels `200`/`201` en parcours client réel).
  3. **Icône cloche invisible en mode sombre** : `color: var(--plum)` → `color: var(--text-primary)` dans [notification-bell.component.ts](ticketflow-frontend/src/app/components/notification-bell/notification-bell.component.ts) (vérifié visuellement sur fond `#1b1120`).
- **Preuves observées dans Chrome Headless CDP** :
  - Visiteur `/agenda` : `Tous (9) · Publié (9) · Stock limité (0)`, `hasFavChip: false`, `hasBookedChip: false`, `favRedirectedToKc: true`, `overflow: false`, **`0` erreur console / HTTP**.
  - Client connecté `/agenda` + `/evenements` (clair & sombre) : **`0` erreur console**, `Publié` en **`rgb(134, 27, 90)`** (`8`), **`♥ Favori`** en **`rgb(225, 29, 72)`** (`1`), paiement complet (`POST /bookings` `201` → `POST /payments` `201` → `POST /payments/{id}/process` `200` → redirection automatique `/billets`), cloche nette en mode sombre.
- **Limites et points backend découverts honnêtement** :
  - `GET /api/v1/tickets/customer/me` renvoie **`500`** (au lieu de `200 []`) lorsqu’un compte Keycloak tout neuf n’a pas encore de ligne dans `customer-service` (`customerClient.getByEmail` lève une exception `404` non interceptée dans `TicketController.resolveAuthenticatedCustomerId`). Pour les comptes existants (`customer.demo`), cela renvoie `200`.
  - Sur le test éphémère `audit4.customer`, `/billets` affichait encore *« Votre paiement est confirmé. Le billet est en cours d’émission. »* au bout de 5 s : la consommation Kafka `PaymentSucceeded` → `booking CONFIRMED` / `ticket ISSUED` mérite d’être vérifiée côté backend dès que Docker Desktop répond normalement.
  - Les commandes `docker exec` sur MySQL étant restées lentes/bloquées en fin de session, il conviendra de vérifier en base l’absence des lignes synthétiques éventuelles de `audit.org` / `audit3.customer` / `audit4.customer` (et de statuer sur `PAY-TEST-001` / `PAY-TEST-002`).

## Lot Sélecteur de langue à drapeaux (`FR ▾ / EN ▾`), Favoris protégés, Carte réelle du Maroc (Leaflet + Esri + GeoJSON unifié) & Audit navigateur complet 6 acteurs

- **Menu de langue à drapeaux (`FR ▾` / `EN ▾`) unifié Angular & Keycloak** :
  - Bouton pilule blanc avec drapeau SVG (FR / UK), code langue et chevron `▾` ouvrant le menu **Français / English** (fermeture au clic extérieur et `Escape`), appliqué à l’identique dans l’en-tête Angular ([app.component.html](ticketflow-frontend/src/app/app.component.html), [app.component.ts](ticketflow-frontend/src/app/app.component.ts), [app.component.scss](ticketflow-frontend/src/app/app.component.scss)) pour les visiteurs comme les utilisateurs connectés, ET dans le thème Keycloak ([template.ftl](infra/themes/ticketflow/login/template.ftl), [ticketflow.css](infra/themes/ticketflow/login/resources/css/ticketflow.css)).
  - **Bug critique corrigé pendant l’audit** : la variable `lt` étant réservée en FreeMarker, Keycloak renvoyait un `500 Internal Server Error`. Renommée en `langTag` et conteneur `ticket-flow-keycloak-1` redémarré (`healthy`) — vérifié visuellement dans Chrome (`00-kc-flag-lang.png`).
- **Verrouillage strict des favoris (authentification obligatoire + bouton cœur)** :
  - Lien `/favoris` du header et filtre rapide `Favoris (N)` masqués tant que l’utilisateur n’est pas connecté.
  - Route `/favoris` protégée par `authGuard` ([app.routes.ts](ticketflow-frontend/src/app/app.routes.ts)) → redirection automatique vers Keycloak `:8180` si déconnecté.
  - Clic sur le bouton **cœur** (love/like) sur une carte événement ou une fiche détail quand déconnecté → redirection vers Keycloak ; quand connecté, le cœur passe en rouge `#ef4444`, le badge rose `Favoris 1` s’actualise dans le header et `/favoris` affiche l’événement.
- **Vraie carte interactive du Maroc bornée (`/carte`)** :
  - Remplacement de l’ancien polygone SVG stylisé par **Leaflet** (`leaflet`, `@types/leaflet`) + **tuiles Esri World Topo Map** (gratuites, sans clé API — après vérification réelle qu’OSM renvoyait un `403 Access blocked` et que CARTO exigeait `API KEY REQUIRED`) + contour réel [morocco.geojson](ticketflow-frontend/src/assets/morocco.geojson) **fusionné en une seule silhouette unifiée du Maroc** (`1 036` points, zéro ligne de séparation interne).
  - Verrouillage strict aux frontières (`maxBounds: [20.2, -18.0]` → `[36.3, -0.5]`, `maxBoundsViscosity: 1.0`, `minZoom: 5`, `maxZoom: 13`, `noWrap: true`), marqueurs circulaires numérotés avec étiquettes directionnelles anti-chevauchement (`Rabat`, `Casablanca`, `Marrakech`), bouton `Recentrer le Maroc` et prix convertis via `CurrencyService`.
- **Correction visuelle détectée sur `/administration`** :
  - Le tableau **Rapprochement réservations / paiements** tronquait légèrement la colonne `Statut` en 1440 px → grille élargie (`minmax(0, 1.45fr) minmax(260px, 1fr)`) et libellés condensés dans [admin-dashboard.component.scss](ticketflow-frontend/src/app/pages/admin/dashboard/admin-dashboard.component.scss) & [admin-dashboard.component.html](ticketflow-frontend/src/app/pages/admin/dashboard/admin-dashboard.component.html) → vérifié **`clips: false` (`605 / 605 px`)**.
- **Résultats de l’audit navigateur réel 6 acteurs (Chrome Headless CDP)** :
  - **Visiteur** : 8 pages publiques + `/carte` (`geojsonStatuses: [200]`, **`10/12` tuiles Esri `256×256` chargées**, 3 villes, 3 marqueurs non-chevauchants), `langMenuOpen: true`, `FR → EN` (`Events`), `favNavVisibleLoggedOut: false`, `favQuickFilterLoggedOut: false`, `favRedirectedToKc: true`, `heartRedirectedToKc: true`, `kcHasLangPill: true`, `kcLangMenuOpen: true`, recherche `Jazz` (`1` carte), mobile sombre `overflow: false`, **`0` erreur console / HTTP**.
  - **`ORGANIZER`** : 10 routes (`dashboard`, `my-events`, `event-form`, `reservations`, `participants`, `promos`, `annonces`, `live`, `statistics`, `controle-entrees`), `promoCreated: true` (`AUD20`), `liveOk` (`2 billets | 1 validé | 50 %`), `overflow: false`, **`0` erreur console / HTTP**.
  - **`CUSTOMER`** : `favNavVisibleLoggedIn: true`, `favFilterVisibleLoggedIn: true`, `heartFillAfterClick: #ef4444`, `favBadgeText: Favoris 1`, `/favoris`, checkout promo `-20 %` (`80,00 €` / `881,38 DH` / `$85,59`), `/reservations`, `/billets`, `/compte`, `/compte/securite`, cloche de notifications, **`0` erreur console**. *(Note : le compte de test éphémère `audit.customer`, créé sans ligne `customer-service`, a reçu `404`/`500` sur `/bookings/customer/me` et `/tickets/customer/me`, comme attendu pour un compte sans synchronisation profil.)*
  - **`SUPPORT`** : atterrit sur `/support`, `overflow: false`, **`0` erreur console / HTTP**. *(Le diagnostic billet `TKT-245163B7-6F2A` avait déjà été validé E2E avec JWT réel en `46e6983`.)*
  - **`ADMIN`** : `/administration` (`loaded: true`, `clips: false`, KPI `11` comptes / `30` événements / `9` publiés / `2` réservations / `435,00 €` paiements), 7 sous-pages (`utilisateurs`, `evenements` + modale `Visualiser`, `moderation`, `categories`, `lieux`, `supervision`, `audit`), **`0` erreur console / HTTP**.
  - **`ENTRY_AGENT`** : isolation stricte (`/administration` et `/evenements` redirigent vers `/controle-entrees`), `overflow: false`, **`0` erreur console / HTTP**.
- **Tests, build & nettoyage** :
  - `ng build` : **OK (`476,78 kB` initial / `126,67 kB` transféré)**.
  - `ng test --watch=false --browsers=ChromeHeadless` : **6/6 SUCCESS**.
  - Nettoyage : les 5 comptes temporaires Keycloak (`audit.*`) supprimés (`204`) ainsi que les lignes synthétiques MySQL (`AUD20`, `Audit Browser%`, `audit.org@ticketflow.test`).

## Lot Multi-devises temps réel (`EUR / MAD / USD`), Checkout Stripe-ready, Favoris badge & Audit E2E visuel complet

- **Conversion de devises en temps réel (`CurrencyService`)** :
  - Nouveau service [currency.service.ts](ticketflow-frontend/src/app/services/currency.service.ts) interrogeant l’API publique gratuite `https://open.er-api.com/v6/latest/EUR` (vérifiée live : `1 EUR = 11,02 DH`, `1 EUR = 1,07 USD`) avec cache `localStorage` (1 h) et taux de secours hors-ligne.
  - Sélecteur global **`EUR / MAD / USD`** ajouté dans le header (à côté de `FR / EN`). Tous les prix sont convertis en direct dans `/evenements`, `/events/:id` et `/events/:id/checkout` tout en conservant le règlement backend exact en `EUR` (cohérent avec `PaymentService.verifyBooking`).
- **Checkout inspiré Stripe (`/events/:id/checkout`)** :
  - Sélecteur de méthode compatible avec l’enum backend `PaymentMethod` (`CREDIT_CARD` Stripe, `DEBIT_CARD` Apple/GPay, `PAYPAL`, `BANK_TRANSFER`).
  - Formatage automatique du numéro de carte et de l’expiration (`MM/AA`), CVC, titulaire, équivalent temps réel `EUR · MAD · USD` + pill *« Taux en direct »*, options additionnelles et code promo. Prêt à basculer vers Stripe live en ajoutant `STRIPE_SECRET_KEY` côté backend.
- **Favoris améliorés** :
  - Badge compteur rose en temps réel sur le lien **`Favoris`** dans le header dès qu’un cœur est cliqué dans `/evenements` ou `/events/:id`, synchronisé avec `/favoris`.
- **Correction d’un vrai bug détecté en test visuel (`503` sur `/api/v1/admin/overview`)** :
  - `ADMIN-SERVICE` n’étant pas enregistré dans Eureka, la route `lb://admin-service` dans [application-docker.yml](services/gateway-api/src/main/resources/application-docker.yml) a été basculée vers `${ADMIN_SERVICE_URL:http://admin-service:8092}`. `gateway` reconstruit et **`healthy`** → `httpErrors: []` sur `/administration`.
- **Audit E2E complet (séquences API, RBAC & Chrome Headless CDP multi-rôles)** :
  - **Séquences API & RBAC** (`sequence-e2e.mjs`) : FX live `ok=true` ; codes promo (`create=200`, `valid=true`, `finalAmount=80`, `toggle=200`, `validWhenOff=false`) ; liens ambassadeurs (`track=200`, `orgSees=true`) ; liste d’attente & avis vérifiés (`200`/`200`) ; matrice RBAC strictement vérifiée (`403`, `403`, `403`, `403`, `200`, `200`).
  - **Parcours visuels réels Chrome** :
    - Public : `À partir de 100,00 €` → **`1 085 DH`** → **`$106,98`**, badge **`Favoris 2`** → `/favoris` affiche **2** cartes, `/carte` clic `Marrakech` → **4 dates**, **`0` erreur console / HTTP**.
    - `CUSTOMER` : connexion via thème Keycloak `ticketflow`, checkout Stripe-ready **`MAD (1 101,72 DH)`** (`overflow: false`), `/aide` et `/compte/securite` (**`0` erreur console / HTTP**).
    - `ORGANIZER` : `/organizer/dashboard`, `/organizer/promos` (générateur `?ref=` vérifié visuellement), `/organizer/live`, `/organizer/annonces`.
    - `ENTRY_AGENT` : isolation stricte vérifiée (`/` et `/evenements` redirigent vers `/controle-entrees`, **`0` erreur console / HTTP**).
    - `ADMIN` : `/administration` (`503` corrigé, **`0` erreur console / HTTP**) et `/administration/moderation`.
  - Comptes temporaires `e2e.vis.*` et lignes de test synthétiques nettoyés après audit.
  - Angular `ng build` : **OK (`468,40 kB` initial)**.

## Lot SaaS Pro (Packs 1, 2 & 3 complets) — 10 nouvelles pages, Flyway `V7`, QR dynamique HMAC, Broadcast Gmail, Live War Room, i18n `FR / EN`, PWA & Playwright

- **Backend & Base de données** :
  - Migration Flyway `services/ticket-service/src/main/resources/db/migration/V7__pro_features.sql` appliquée en live dans MySQL (`version=7 | pro features | success=1`) : 7 nouvelles tables (`promo_codes`, `waitlist_entries`, `event_reviews`, `event_announcements`, `event_moderations`, `ticket_transfers`, `referral_clicks`).
  - `ProFeaturesController.java` (`/api/v1/pro/**`) : codes promo (création, toggle, validation), liens ambassadeurs (`?ref=`), liste d’attente, avis vérifiés (`VALIDATED`), QR dynamique HMAC-SHA256 tournant toutes les 30 s, transfert atomique de billet (invalidation de l’ancien code + émission d’un nouveau), historique d’annonces, liste des participants (e-mail masqué pour `SUPPORT`), modération `ADMIN`, et métriques `Live` par heure.
  - `BroadcastController.java` (`notification-service`) : `POST /api/v1/notifications/broadcast` (envois d’annonces HTML réelles via Gmail SMTP, réservé `ORGANIZER` / `ADMIN`).
  - `gateway-api` : routes `/api/v1/pro/**` et règles d’accès (`reviews/event/**`, `promos/validate`, `referrals/track` publics ; endpoints métiers protégés JWT).
- **10 nouvelles pages Angular & fonctionnalités transverses** :
  - **Pack 1 (Client & Business)** : `/carte` (carte interactive SVG du Maroc + liens OpenStreetMap par date), `/favoris` (événements & organisateurs suivis), `/organisateurs/:id` (vitrine publique + bouton Suivre), `/organizer/promos` (codes promo + générateur `?ref=` + suivi des clics), `/organizer/annonces` (diffusion Gmail HTML réel + historique), codes promo & options additionnelles (parking, boisson, programme) dans `/checkout`, avis vérifiés + liste d’attente + tracking `?ref=` dans `/events/:id`.
  - **Pack 2 (Anti-fraude & Jour J)** : `/billets/:id/transfert` (QR dynamique rotatif 30 s + transfert atomique invalidant l’ancien code), `/organizer/participants` (liste filtrable + export CSV + liste d’attente), `/organizer/live` (War Room temps réel auto-refresh 10 s + courbe d’entrées par heure), manifest PWA (`manifest.webmanifest`).
  - **Pack 3 (Gouvernance, i18n & Qualité)** : `/administration/moderation` (suspension/signalement/réhabilitation tracés), `/compte/securite` (2FA/TOTP via Keycloak `CONFIGURE_TOTP`, mot de passe, session), bascule globale **`FR / EN`** dans le header (`I18nService`), et suite smoke E2E Playwright (`ticketflow-frontend/e2e/ticketflow.spec.ts`).
- **Résultats vérifiés** :
  - Maven : `gateway-api` **1/1**, `ticket-service` **31/31**, `notification-service` **2/2** (**0 échec**).
  - Docker Compose : **16/16 conteneurs actifs et `healthy`**.
  - Probes live Gateway : `reviews_pub=200`, `promo_val_pub=200`, `gw_health=200`, `promos_mine_noauth=401`, `mod_noauth=401`, `live_noauth=401`, `broadcast_noauth=401`.
  - Angular : `ng build` **OK (`464,69 kB` initial)** ; `ChromeHeadless` **6/6 OK (`0,652 s`)**.
  - Chrome Headless CDP (`verify-pro.mjs`) : `/carte` (3 villes, 9 dates, `overflow: false`), `/organisateurs/ticketflow-live` (9 cartes, `overflow: false`), `/favoris` (`overflow: false`), bascule `FR → EN` vérifiée (`Events · Calendar · Map · Favorites`), **`0` erreur console**.
- **Reste à faire / décisions utilisateur** :
  - Décider si les deux paiements de test historiques `PAY-TEST-001` / `PAY-TEST-002` doivent être supprimés (laissés intacts par prudence).
  - Installer `@playwright/test` (`npm i -D @playwright/test`) si vous souhaitez exécuter `e2e/ticketflow.spec.ts` en CI.

## Thème Keycloak personnalisé `ticketflow` (FR/EN) & pages publiques cohérentes

- **Thème Keycloak `ticketflow` (`infra/themes/ticketflow/`) monté dans `compose.yaml` et activé sur le realm live** :
  - Pages harmonisées (aubergine `#1b1120`, vin `#861b5a`, fond `#f9f7f8`, logo billet SVG sans fond, mise en page éditoriale 2 colonnes, sélecteur `FR / EN`, lien `← Catalogue` et pied de page assorti) : **Connexion**, **Création de compte client** (`CUSTOMER` uniquement), **Mot de passe oublié**, **Changement de mot de passe**, **Mise à jour du profil**, **Vérification e-mail**, **Confirmation de déconnexion** et **Erreurs**.
  - **Thème e-mail HTML `ticketflow`** (`infra/themes/ticketflow/email/html/template.ftl`) + configuration **`smtpServer` Gmail** appliquée sur le realm Keycloak live (sans secret commité) pour l’envoi réel des liens « Mot de passe oublié ».
  - Bouton natif `button[data-password-toggle]` vide masqué proprement dans `ticketflow.css`, ne laissant qu’une seule icône œil fonctionnelle par champ mot de passe.
- **Pages publiques & sécurité du compte Angular** :
  - Nouvelles routes [info-page.component.ts](ticketflow-frontend/src/app/pages/info/info-page.component.ts) : **`/a-propos`**, **`/contact`**, **`/conditions`** et **`/confidentialite`**, reliées depuis le footer Angular et le footer Keycloak.
  - Bouton **« Changer mon mot de passe »** ajouté dans [account.component.html](ticketflow-frontend/src/app/pages/account/account.component.html) via `AuthService.changePassword()` (`action: 'UPDATE_PASSWORD'`).
  - **Vérification visuelle réelle Chrome Headless CDP** :
    - Connexion (desktop `1440×960` + mobile `390×844`), Inscription (`Créer un compte client`), Mot de passe oublié (`Mot de passe oublié ?`), et `/a-propos` : `overflow: false`, `0` erreur console, `0` erreur HTTP.
- **Note `SUPPORT` dans `/administration/utilisateurs`** : déjà pris en charge dans `AdminController.java` (`CreatableRole.SUPPORT`, `EditableRole.SUPPORT`) et dans l’interface Angular `AdminUsersComponent` (création, attribution/retrait et suppression).

## Lot final vérifié E2E — Gmail SMTP réel, Logo transparent, `SUPPORT` E2E & Assistant IA hybride RAG + Ollama `llama3.2`

- **Gmail SMTP réel activé et confirmé** :
  - Configuré dans `.env` (ignoré par Git, aucun secret commité) pour `simo.horrovlog2004@gmail.com` (`smtp.gmail.com:587`, STARTTLS).
  - Envoi réel confirmé depuis l’intérieur de `ticket-flow-notification-service-1` (`healthy`) : `SSL certificate verify ok`, `235 2.7.0 Accepted`, `250 2.0.0 OK` (`gsmtp`).
- **Logo TicketFlow sans fond** :
  - Carré magenta/prune retiré dans [app.component.html](ticketflow-frontend/src/app/app.component.html), [app.component.scss](ticketflow-frontend/src/app/app.component.scss), [footer.component.html](ticketflow-frontend/src/app/components/footer/footer.component.html), [footer.component.scss](ticketflow-frontend/src/app/components/footer/footer.component.scss) et [ticketflow-logo.svg](ticketflow-frontend/src/assets/ticketflow-logo.svg). Couleur de navbar `--plum` conservée.
  - Vérifié visuellement en Chrome Headless CDP (`headerMarkBg = rgba(0, 0, 0, 0)`, `footerMarkBg = rgba(0, 0, 0, 0)`) en mode clair et sombre.
- **Test E2E complet `SUPPORT` (avec vrais jetons Keycloak JWT)** :
  - Compte `support.demo` créé dans Keycloak avec le rôle `SUPPORT`.
  - Flux validé via Gateway : `CUSTOMER POST /incidents` (`200`, `OPEN`), `GET /me` (`200`), `CUSTOMER GET /incidents` (`403`), `SUPPORT GET /incidents` (`200`), `SUPPORT PATCH RESOLVED` (`200`), `GET /support/tickets/lookup?code=TKT-245163B7-6F2A` (`200`, e-mail masqué `cu***@ticketflow`, `hasQrRaw: false`, `hasPrice: false`), `SUPPORT GET /admin/overview` (`403`), `SUPPORT GET /admin/users/keycloak` (`403`).
  - Compte temporaire `e2e.customer` et incident synthétique nettoyés après validation.
- **Correction de 2 vrais bugs IA / MCP & test live hybride RAG + Ollama `llama3.2`** :
  - Bug 1 : `AssistantService` demandait `size=50` à `mcp-server` alors que `McpHttpController` limitait `size` à `20` (rejet `-32602`). Corrigé dans les deux (`size=20` et plafond relevé à `50`).
  - Bug 2 : le timeout async Spring MVC par défaut (`30 s`) coupait le premier appel Ollama (`503 AsyncRequestTimeoutException`). Corrigé avec `spring.mvc.async.request-timeout: 75000`, timeout Ollama `60 s`, `keep_alive: 15m` et `num_predict: 140`.
  - Routage hybride RAG + agrégation par ville dans le message utilisateur :
    - *« donne mois les date des evenement »* → `HTTP=200` (`5,8 s`), liste exacte des 8 prochaines dates + liens `/events/ID`, `/agenda`, `/evenements`.
    - *« combien d'evenements sont publies a Marrakech ? »* → `HTTP=200` via **Ollama `llama3.2`**, réponse exacte **`« Il y a 4 événements publiés à Marrakech. »`**.
    - *« comment telecharger mon billet PDF ? »* → `HTTP=200` (`2,1 s`), procédure complète vers `/billets` et `/reservations`.
  - Tests Maven : `mcp-server` **7/7**, `ai-assistant-service` **5/5** (**0 échec**). Build Angular : **OK** (`452,24 kB` initial).

## Lot `SUPPORT`, Ollama `llama3.2` live & catalogue enrichi (9 événements publiés)

- **Acteur `SUPPORT` complet (moindre privilège strict)** :
  - **Backend** :
    - Migration Flyway `services/ticket-service/src/main/resources/db/migration/V6__support_incidents.sql` (`support_incidents`) appliquée en live dans MySQL (`version=6, success=1`).
    - `SupportIncidentController.java` : `POST /api/v1/support/incidents`, `GET /api/v1/support/incidents/me`, `GET /api/v1/support/incidents`, `PATCH /api/v1/support/incidents/{id}`, et `GET /api/v1/support/tickets/lookup` (e-mail masqué, **zéro** payload QR brut, **zéro** donnée financière).
    - Sécurité : `TicketCustomerSecurity.java`, `gateway-api/SecurityConfig.java` & `application-docker.yml` (`/api/v1/support/**` protégé JWT).
    - `AdminController.java` : rôle `SUPPORT` ajouté à `DISPLAYED_ROLES`, `EditableRole` et `CreatableRole`.
    - Rôle Keycloak `SUPPORT` vérifié présent dans le realm live `ticketflow`.
  - **Frontend** :
    - `pages/support/support-dashboard.component.ts` (`/support`, réservé `SUPPORT`/`ADMIN`) et `pages/support/customer-help.component.ts` (`/aide`, dépôt et suivi des demandes client).
    - `auth.service.ts` (`workspacePath` → `/support`), `app.routes.ts`, `app.component.html`, `account.component.ts`, `notification-bell.component.ts`.
    - `admin-users.service.ts`, `admin-users.component.ts` et `admin-users.component.scss` (types, libellé `Support client`, badge `.role-support` ; budget CSS repassé sous `10,00 kB`).
- **LLM réel branché sur Ollama local** :
  - `.env` configuré avec `LLM_PROVIDER=ollama`, `LLM_MODEL=llama3.2`, `LLM_API_URL=http://host.docker.internal:11434/api/chat` (+ modèle SMTP Gmail commenté prêt à compléter par l’utilisateur).
  - Vérifié depuis l’intérieur de `ticket-flow-ai-assistant-service-1` : variables d’environnement présentes et `http://host.docker.internal:11434/api/tags` retourne `llama3.2:latest` et `moondream:latest`.
- **Catalogue enrichi en base** : 7 événements publiés supplémentaires → **9 `PUBLISHED`** (21 `DRAFT` conservés pour les diagnostics organisateur) sur Rabat, Casablanca et Marrakech.
- **Tests, déploiement Docker & vérification visuelle observés** :
  - Maven : `gateway-api` **1/1**, `event-service` **16/16** (+8 MySQL ignorés), `ticket-service` **31/31** (**0 échec**).
  - Angular : `ng build` **OK (`452,06 kB` initial)** ; `ChromeHeadless` **6/6 OK (`0,443 s`)**.
  - Docker Compose : pile reconstruite (`ticket-service`, `event-service`, `notification-service`, `mcp-server`, `ai-assistant-service`, `gateway`, etc.) — **16/16 conteneurs actifs et `healthy`**.
  - Probes Gateway live : `/api/v1/events` → `200`, `/actuator/health` → `200`, `/api/v1/support/incidents`, `/api/v1/support/incidents/me`, `/api/v1/support/tickets/lookup?code=TKT-E935E30D-0079` → **`401`** sans JWT ; `ai-assistant-service:8091/actuator/health` → **`UP`**.
  - Chrome Headless CDP (`verify-v3.mjs`) : `/evenements` (**9 cartes**, `overflow: false`), `/agenda` (**`février 2027`**, **9 dates**, `overflow: false`), `/support` déconnecté → redirection Keycloak PKCE S256 ; **`0` erreur console**, **`0` erreur HTTP**.
- **Reste à faire manuellement par l’utilisateur** :
  - **Gmail SMTP réel** : renseigner votre propre **mot de passe d’application Google** dans `.env` (les lignes commentées `SMTP_*` sont déjà prêtes), puis `docker compose up -d notification-service`.
  - **Test connecté `SUPPORT` / `/aide`** : créer un compte `SUPPORT` depuis `/admin/users` (le rôle existe déjà dans Keycloak), déposer un incident sur `/aide` avec `customer.demo`, et le traiter + tester le lookup de billet masqué sur `/support`.
  - Décider si les deux paiements historiques `PAY-TEST-001` / `PAY-TEST-002` doivent être nettoyés, et valider le commit/push propre de ce lot.

## Lot RAG IA, Agenda virtuel `/agenda`, nouveau logo, Dashboard/Stats `ORGANIZER` & Admin lecture seule

- **Assistant IA RAG + LLM (`ai-assistant-service` + `chatbot.component.ts`)** :
  - `LlmClient.java` : ajout du support **Ollama local** (`LLM_PROVIDER=ollama`, sans clé externe) en plus de **Gemini**, **OpenAI** et **Anthropic**.
  - `AssistantService.java` : vrai moteur **RAG** ancré dans le catalogue MCP en direct (`search_public_events` taille 50) + base de connaissances TicketFlow (`KB_CHUNKS` : PDF, groupes, annulation, profil, agenda, contrôle d’entrée), normalisation sans accents, anti-stop-words FR et tolérance aux fautes de frappe (`hasFuzzyMatch`). Corrige directement les questions naturelles comme *« donne mois les date des evenement »*, tarifs, lieux et nombre d’événements.
  - `chatbot.component.ts` : suggestions mises à jour et détection des liens `/agenda` et `/controle-entrees`.
  - Nouveau test unitaire `ragAnswersEventDatesQueryInFrench()` : **5/5 réussis** dans `AiAssistantApplicationTests`.
- **Nouveau logo SVG professionnel TicketFlow** : silhouette de billet perforé dans header, footer et `assets/ticketflow-logo.svg`.
- **Agenda virtuel interactif (`/agenda`)** : `pages/agenda/agenda.component.ts` (grille mensuelle avec saut automatique au prochain événement publié — vérifié en live sur **Février 2027** avec 2 événements — sélection par jour, timeline latérale, export `.ics`, mode clair/sombre et mobile sans débordement).
- **Refonte `ORGANIZER` Dashboard & Statistiques (single-page)** :
  - `organizer-dashboard.component.*` : suppression du dump de tous les événements ; nouveaux KPIs, répartition visuelle du portefeuille, bloc **Aide à la décision & diagnostics** (brouillons à publier, événements sans tarifs, échéances 30 jours) et tableau compact **Top 5 « À surveiller »**.
  - `statistics.component.*` : **vue globale par défaut** sur tous les événements du compte (publiés, brouillons, clôturés/annulés, billets payés, CA confirmé, taux de remplissage, recommandations, comparatif cliquable) + bascule **sur la même page** vers un événement précis.
- **Administration — Événements en lecture seule** : `admin-events.component.*` — suppression du bouton `Éditer` inutile et remplacement de `alert()` sur `Visualiser` par une vraie **modale en lecture seule** (métadonnées + tarifs).
- **Profil inline (`/compte`)** : modification sur la même page (photo optionnelle, téléphone, ville, bio) + préférences J-1 / H-2 (compléments locaux), avec lien clair vers Keycloak pour changer l’e-mail/nom officiel vérifié.
- **SMTP réel (prêt pour Gmail)** : variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_AUTH`, `SMTP_STARTTLS`, `NOTIFICATION_FROM` exposées dans `notification-service/application.yml`, `NotificationSender.java` et `compose.yaml` (Mailpit reste le défaut local).
- **Tests & déploiement observés** :
  - Maven : `notification-service` **2/2**, `ai-assistant-service` **5/5** (0 échec).
  - Docker : `ai-assistant-service` et `notification-service` reconstruits et **`UP` / `healthy`**.
  - Angular : `ng build` **OK** (`451,29 kB` initial, correction warning `NG8107` appliquée après build), `ChromeHeadless` **6/6 OK (`0,877 s`)**.
  - Inspection visuelle réelle Chrome CDP (`home-logo.png`, `agenda-desktop.png`, `agenda-dark.png`, `agenda-mobile.png`) : `0` erreur console, `0` débordement desktop/mobile, mode sombre net, logo billet SVG net, `/agenda` positionné automatiquement sur **Février 2027**.

## Lot final — Notifications HTML + cloche header, calendrier `.ics`, stats Jour J, IA/MCP & graphiques

- **Vague 2 ajoutée et testée** :
  - `notification-service` : rappel automatique **H-2 (`EventReminder2H`)** en plus du rappel **J-1 (`EventReminder`)** dans `NotificationSender.java` et `NotificationController.java`.
  - `gateway-api` : filtre de **rate limiting** par IP (`RateLimitFilter.java` : 120 req/min sur `/api/v1/entries/**`, 30 req/min sur `/api/assistant/**`, HTTP `429` + `Retry-After`).
  - `pages/bookings/receipt-pdf.ts` + bouton **« Reçu PDF »** dans `bookings.component.*` (reçu A4 TicketFlow téléchargeable).
  - `pages/checkout/checkout.component.*` : **compte à rebours `10:00`** avant expiration de la session (alerte rouge sous 2 min).
  - `services/favorites.service.ts` + cœur favoris sur `event-list.component.*` et `event-detail.component.*`, et **filtres rapides** (`Tous`, `Aujourd’hui`, `Ce week-end`, `Ce mois`, `Places dispo`, `Favoris`).
  - `pages/account/account.component.*` : section **Préférences de notifications** (confirmations, J-1, H-2). Note : persistées localement côté navigateur en attendant le câblage direct sur `PUT /api/v1/customers/{id}/preferences`.
  - `pages/organizer/entry/entry.component.ts` : **vibration mobile** (`navigator.vibrate`) + **historique de session** des 6 derniers scans (zéro donnée personnelle/financière).
  - **Thème sombre aubergine** (`[data-theme='dark']` dans `styles.scss` + bouton lune/soleil dans `app.component.*`).
  - Suppression des 2 dossiers legacy non routés (`pages/organizer/dashboard/` et `pages/organizer/reservations-tracking/`).
  - Nouveau `README.md` avec **schéma Mermaid**, tableau des acteurs, URLs locales et **scénario de démo jury en 5 minutes**.
  - Tests rejoués : `gateway-api` **1/1 OK**, `notification-service` **2/2 OK**, Angular `ng build` **OK (`449,60 kB` initial, 0 warning budget CSS)**, Angular `ChromeHeadless` **6/6 OK (`0,68 s`)**.
- **Vague 3 (finitions & validation live Docker — 16/16 conteneurs UP)** :
  - **Duplication d’événement en 1 clic** : bouton `Dupliquer` dans `pages/organizer/event-list/event-list.component.html` → `/organizer/event-form?duplicate={id}` (pré-remplissage en brouillon avec nouveaux tarifs sans `id`).
  - **Export CSV des admissions** : bouton `Exporter CSV` dans `pages/organizer/entry/entry.component.ts` (via `downloadCsv`, protection anti-injection de formule Excel).
  - **Filtre `Prix max (€)`** ajouté à côté des pastilles rapides dans `components/event-list/event-list.*`.
  - Build Angular final : **réussi** (`449,60 kB` initial, 0 warning budget CSS) ; `ChromeHeadless` : **6/6 réussis** (`0,767 s`).
  - **Déploiement Docker complet réussi** (`docker compose -f compose.yaml up -d --build ticket-service notification-service mcp-server ai-assistant-service gateway`) : **16/16 conteneurs actifs**, dont `mcp-server`, `ai-assistant-service`, `notification-service`, `ticket-service`, `admin-service`, `gateway`, `keycloak`, `mysql`, `kafka`, `smtp` tous **`UP` / `healthy`**.
  - **Probes live Gateway vérifiées** :
    - `events`, `categories`, `venues`, `actuator/health` → **`200`**
    - `notifications/me`, `entries/events/2/stats`, `assistant/conversations`, `admin/overview` → **`401`** (JWT strictement exigé)
    - `mcp-server:8090/actuator/health` → **`UP`**
    - `ai-assistant-service:8091/actuator/health` → **`UP`**
    - `notification-service:8087/actuator/health/readiness` → **`UP`**
- **Vérification visuelle réelle via Chrome Headless CDP (desktop `1440×1000` + mobile `390×844` + mode sombre + Keycloak)** :
  - **16/16 conteneurs Docker `healthy`** ; **6/6 services Eureka `UP`** ; CORS Gateway ↔ `http://127.0.0.1:4200` vérifié (`200`) ; `mcp-server`, `ai-assistant-service` et `notification-service` vérifiés (`health=200`, `noauth=401`).
  - **Rate limiting Gateway vérifié en live** : 35 appels POST consécutifs sur `/api/assistant/conversations` → `29 × 401` (+ 1 sonde initiale = 30/min) puis **`6 × 429 Too Many Requests`**.
  - **Redirection Keycloak PKCE S256 vérifiée** : `/controle-entrees` non connecté redirige vers `http://127.0.0.1:8180/realms/ticketflow/protocol/openid-connect/auth?...&code_challenge_method=S256` et affiche la page de connexion.
  - **5 défauts visuels détectés et corrigés à la suite de l’inspection réelle des captures** :
    1. *Mode sombre cassé* (`--plum` inversé en blanc `#f6edf4`, header et bannière événement illisibles) → `--plum` maintenu aubergine `#1b1120` et création de `--heading-color` (`#1b1120` clair / `#f6edf4` sombre) dans `styles.scss`, `event-detail.component.scss`, `home.component.scss`, `chatbot.component.scss`, `footer.component.scss`.
    2. *Bouton thème sombre* (cercle blanc choquant dans le header sombre) → intégré avec bordure translucide dans `app.component.html`/`.scss`.
    3. *Image éditoriale d’accueil trop haute* → recadrée `aspect-ratio: 4 / 3; max-height: 440px` (`home.component.scss`).
    4. *Titre `/evenements` trop grand* (4 lignes, cartes sous la ligne de flottaison) → compacté pour afficher recherche + filtres + carte au-dessus de la ligne de flottaison (`events.component.scss`).
    5. *Champ `Prix max (€)` en doublon* à côté des pastilles rapides → retiré de `event-list.component.html` (conservé dans le formulaire de recherche).
    6. *Timeout `silent-check-sso`* abaissé de `5 s` à `2,5 s` (`auth.service.ts`).
  - **Résultat final sur les captures** : `0` erreur console, `0` erreur HTTP, `0` débordement horizontal sur desktop (`1440×1000`) et mobile (`390×844`), mode sombre aubergine parfaitement lisible, favoris (`Favoris (0) → Favoris (1)`), sélection de tarif `Normal / VIP / VVIP`, `.ics` / partage / favoris et panneau chatbot non connecté vérifiés visuellement.
  - **Revalidation finale** : Angular `ng build` **OK (`450,13 kB` initial, 0 warning budget CSS)** ; Angular `ChromeHeadless` **6/6 OK (`0,661 s`)**.
  - **Reste à tester avec comptes connectés** (les mots de passe ne sont pas stockés ni saisis automatiquement) : cloche de notifications `CUSTOMER`, téléchargement PDF billet/reçu, e-mail HTML dans Mailpit (`:8025`) après nouvelle commande, compteur Jour J `/controle-entrees` (`agent1.demo` / `organizer1.demo`), duplication d’événement (`organizer1.demo`), et échanges chatbot ↔ MCP connecté.

- **Sauvegarde Git réalisée avant ce lot** : commit `85c4215` poussé sur `origin/feature/nihmatouallah-mohamed-amine`. Les anciens fichiers déjà indexés contenant des identifiants de démo ont été volontairement exclus du commit et préservés hors historique GitHub.
- **Notifications complètes (`notification-service` + `gateway-api` + Angular)** :
  - `NotificationSender.java` : gabarit **HTML TicketFlow** (aubergine `#1b1120` / vin `#861b5a`) avec titre de l’événement, date, lieu, référence, montant et bouton CTA vers Angular (`/billets?reservation={id}` ou `/reservations`) + alternative texte brut (`MimeMessageHelper` multipart).
  - `NotificationSecurityConfig.java` + `NotificationController.java` : endpoint sécurisé JWT `GET /api/v1/notifications/me` (filtre strict sur les réservations du client via `booking-service` avec le jeton de l’appelant), routé via `gateway-api` (`/api/v1/notifications/**` → `notification-service:8087`).
  - `components/notification-bell/notification-bell.component.ts` intégré dans `app.component.*` : icône cloche SVG monochrome dans le header, badge de non-lus, **« Tout lire »** persisté par utilisateur dans `localStorage`, notifications réelles MySQL pour `CUSTOMER` et raccourcis opérationnels par rôle pour `ORGANIZER`, `ADMIN` et `ENTRY_AGENT`.
- **Expérience client & tableaux de bord** :
  - `services/calendar.util.ts` : export calendrier **`.ics`** (RFC 5545) branché sur `event-detail.component.*` (avec bouton **« Partager le lien »**) et sur les billets ouverts dans `tickets.component.*`.
  - Graphiques barres proportionnelles intégrés (sans dépendance externe, `tabular-nums`) dans `admin-dashboard.component.html` (taux de publication, billets validés, réservations confirmées) et `organizer/statistics/statistics.component.html` (répartition Confirmées / En attente / Restantes).
- **Contrôleur d’entrée (`ticket-service` + `entry.component.ts`)** :
  - `EntryControlService.java` & `EntryController.java` : ajout de l’endpoint lecture seule `GET /api/v1/entries/events/{eventId}/stats` (aucune modification de `lookup()` ni `validate()`).
  - `entry.component.ts` : bandeau **Jour J en direct** (`X / Y entrées validées` + barre de progression + `Actualiser`) rafraîchi automatiquement après chaque validation, et option **« Son actif / Son coupé »** (Web Audio API). Style ajusté sous le budget `10 kB`.
- **Assistant IA & MCP activés** :
  - `mcp-server` : ports par défaut corrigés (`event-service:8082`, `booking-service:8083`) dans `application.yml`, `EventServiceClient.java` et `BookingServiceClient.java`.
  - `ai-assistant-service` : ajout du support **Gemini** dans `LlmClient.java` (en plus d’OpenAI et Anthropic) et mode **FAQ française + extraction locale de mots-clés MCP** dans `AssistantService.java` pour fonctionner réellement même sans clé API externe.
  - `compose.yaml` & `gateway-api/application-docker.yml` : ajout de `mcp-server` et `ai-assistant-service` dans `compose.yaml`, routage direct interne `/api/assistant/**` → `http://ai-assistant-service:8091`.
  - `chatbot.component.*` : parsing automatique des routes (`/events/:id`, `/evenements`, `/reservations`, `/billets`, `/compte`) en boutons/liens Angular cliquables.
  - Tests `McpServerApplicationTests` et `AiAssistantApplicationTests` isolés de Keycloak via `@MockitoBean JwtDecoder`.
- **Résultats de tests observés** :
  - `gateway-api` : **réussi**.
  - `ticket-service` : **31/31 réussis, 0 échec, 0 ignoré**.
  - `notification-service` : **2/2 réussis, 0 échec**.
  - `mcp-server` : **7/7 réussis, 0 échec**.
  - `ai-assistant-service` : **4/4 réussis, 0 échec**.
  - Angular `ng build` : **réussi** (`447,48 kB` initial ; zéro warning de budget CSS ; warnings CommonJS préexistants `jspdf`/`canvg`).
  - Angular `ChromeHeadless` : **6/6 réussis** (`0,551 s`).
- **Point d’attention environnement** :
  - Les conteneurs Docker étaient arrêtés lors de la dernière vérification (`docker ps` vide). Reconstruire et relancer la pile mise à jour avec :
    `docker compose -f compose.yaml up -d --build notification-service ticket-service gateway mcp-server ai-assistant-service`
  - Rester à valider en live une fois Docker relancé : e-mails HTML dans Mailpit (`http://127.0.0.1:8025`), cloche de notifications connectée (`CUSTOMER`), compteur Jour J dans `/controle-entrees`, et échanges chatbot ↔ MCP.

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
