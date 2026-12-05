# Customer Service

Customer Service gère les profils, les préférences et le statut des comptes. Booking
Service fournit l’historique des réservations et les statistiques d’achat.

## API

Base `/api/v1/customers`. Les routes CRUD restent aussi accessibles sous `/api/customers`.

| Méthode | Chemin relatif | Action |
|---|---|---|
| POST | `/` | Créer un profil |
| GET | `/` | Lister les profils |
| GET, PUT, DELETE | `/{id}` | Consulter, modifier ou supprimer logiquement un profil |
| GET, PUT | `/{id}/preferences` | Consulter ou remplacer les préférences |
| PATCH | `/{id}/activate`, `/{id}/deactivate` | Modifier le statut du compte |
| GET | `/{id}/bookings?page=0&size=20` | Consulter l’historique paginé |
| GET | `/{id}/statistics` | Compter les réservations confirmées et les événements distincts, puis sommer les achats par devise |

Les préférences comprennent `emailNotifications`, `smsNotifications`, `preferredLanguage`,
`favoriteCategoryIds` et `favoriteCities`. Le profil initial active les notifications
par email et utilise le français. La suppression logique conserve l’identifiant et
l’adresse email en base. Un compte supprimé est masqué et son email reste réservé.

Les statistiques comptent les événements réservés. La mesure de présence dépendra du
scan des billets. Les routes qui dépendent de Booking renvoient HTTP 503 si ce service
est indisponible.

## Démarrage et vérification

Avec Java 21 et MySQL 8.4, depuis la racine du dépôt.

```bash
./mvnw -pl services/customer-service spring-boot:run
./mvnw -pl services/customer-service test
```

Flyway applique les migrations au démarrage. Pour configurer MySQL, utiliser
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME` et `DB_PASSWORD`.
Le port par défaut est `8081`. Booking est joint via `BOOKING_SERVICE_URL`, qui vaut
`http://localhost:8083` par défaut. Swagger est accessible à `/swagger-ui.html` et
le document OpenAPI à `/v3/api-docs`.

Pour démarrer Customer avec un PostgreSQL dédié dans Docker.

```bash
docker compose -f infra/docker-compose.yml up --build customer-service
```

Le profil par défaut est `mysql`. Définir `DB_USERNAME` et `DB_PASSWORD`.
Le port MySQL local par défaut est 3307. Les fichiers PostgreSQL historiques sont
conservés. Les tests `CustomerMySqlTest` se lancent avec `TICKETFLOW_MYSQL_TEST=true`
et les variables `DB_*` vers une base dédiée aux tests.
