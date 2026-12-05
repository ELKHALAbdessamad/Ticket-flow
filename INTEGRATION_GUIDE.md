# Guide d'intégration TicketFlow

## Prérequis

- Docker Desktop installé et démarré
- Node.js 18+ et npm
- Maven 3.8+
- Java 21

## Démarrage complet de l'environnement

### 1. Préparer les variables d'environnement

```bash
cd /Volumes/DQ1/Ticket-flow
cp .env.example .env
```

Vérifier que le fichier `.env` contient les mots de passe générés.

### 2. Démarrer l'infrastructure Docker

```bash
# Démarrer Docker Desktop
# Puis lancer les conteneurs

docker-compose up -d mysql database-init
docker-compose up -d discovery config-server
docker-compose up -d event-service booking-service customer-service
docker-compose up -d gateway
```

### 3. Vérifier les services

```bash
# MySQL
docker-compose ps mysql

# Eureka Discovery
curl http://localhost:8761

# Config Server
curl http://localhost:8888/actuator/health

# Event Service
curl http://localhost:8082/actuator/health
curl http://localhost:8082/api/v1/categories

# Booking Service
curl http://localhost:8083/actuator/health

# Customer Service
curl http://localhost:8081/actuator/health

# API Gateway
curl http://localhost:8080/actuator/health
```

### 4. Démarrer le frontend Angular

```bash
cd ticketflow-frontend
npm install
npm start
```

Ouvrir http://localhost:4200

## Tests d'intégration

### Test Event Service seul (sans Docker)

Si vous avez MySQL local qui tourne :

```bash
# Configuration dans services/event-service/src/main/resources/application.yml
# Vérifier :
# - spring.datasource.url: jdbc:mysql://localhost:3306/ticketflow_event
# - DB_USERNAME et DB_PASSWORD

cd services/event-service
../../mvnw clean test
../../mvnw spring-boot:run
```

Tester :
```bash
curl http://localhost:8082/api/v1/events
curl http://localhost:8082/api/v1/categories
```

### Test du parcours complet

1. **Créer un client**
```bash
curl -X POST http://localhost:8080/customer-service/api/v1/customers \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jean",
    "lastName": "Dupont",
    "email": "jean.dupont@example.com",
    "phone": "+33612345678"
  }'
```

2. **Créer un événement** (via Event Service)

3. **Consulter depuis Angular** : http://localhost:4200

4. **Créer une réservation**

5. **Effectuer un paiement** (Payment Service - à développer)

6. **Consulter les billets** (Ticket Service - à développer)

## Troubleshooting

### MySQL ne démarre pas
```bash
docker-compose logs mysql
docker-compose down -v
docker-compose up -d mysql
```

### Service ne démarre pas
```bash
docker-compose logs [service-name]
docker-compose restart [service-name]
```

### Réinitialiser complètement
```bash
docker-compose down -v
docker volume prune -f
rm -rf services/*/target
docker-compose up -d
```

### CORS sur Angular
Si CORS bloque les requêtes, ajouter un proxy Angular :

Créer `ticketflow-frontend/proxy.conf.json` :
```json
{
  "/api": {
    "target": "http://localhost:8082",
    "secure": false,
    "changeOrigin": true
  }
}
```

Modifier `package.json` :
```json
"start": "ng serve --proxy-config proxy.conf.json"
```

## État actuel (23 novembre 2024)

**Services opérationnels avec tests :**
- ✅ Event Service (12 tests)
- ✅ Booking Service (14 tests)
- ✅ Customer Service (12 tests)

**Infrastructure :**
- ✅ MySQL 8.4 dans Docker
- ✅ Eureka Discovery
- ✅ Config Server
- 🟡 API Gateway (basique)

**Frontend :**
- ✅ Angular 17 compilé
- ✅ Catalogue public développé
- ⏳ Intégration à tester

**À développer :**
- ❌ Payment Service
- ❌ Ticket Service
- ❌ Notification Service
- ❌ Kafka
