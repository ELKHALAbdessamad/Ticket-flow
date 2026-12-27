# TicketFlow — État de validation

Branche locale `feature/nihmatouallah-mohamed-amine`. Pile de référence `compose.yaml`.

## Relais au binôme

- ADMIN vérifié dans Angular. Les quatre comptes Keycloak se chargent et la recherche ciblée retourne un compte.
- ORGANIZER vérifié avec les deux profils. Chacun voit ses 15 événements et le second ne peut pas ouvrir la gestion de Jazz au crépuscule du premier. Jazz au crépuscule est publié.
- CUSTOMER a réservé un billet VIP avec paiement simulé confirmé. MySQL confirme la réservation, le billet et les notifications. Le téléchargement du QR code reste à vérifier dans Angular.
- Tests ciblés réussis. Booking 9, Ticket 18, Notification 2 et Angular 6.

## Dernière reprise

- Session ADMIN vérifiée dans le navigateur. Tableau de bord chargé avec 4 comptes et 30 brouillons. Gestion des catégories accessible. La fenêtre de lieu affiche Annuler et Créer dans un panneau défilant. La page Utilisateurs signale toujours une erreur Keycloak. Event Service utilise encore son ancien client technique. La réparation avec le scope `kc-admin-api` reste à appliquer et à vérifier.

- ADMIN Utilisateurs. Depuis Event Service, le client applicatif configuré reçoit HTTP 401 au point de délivrance du jeton Keycloak. Le mode `-RepairAdminDirectory` prépare un client de service dédié, contrôle la lecture de la liste et redéploie Event Service. Il exige la connexion locale à un administrateur Keycloak. Le nouveau client reste à provisionner et les pages protégées restent à vérifier.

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
