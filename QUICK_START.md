# TicketFlow - Quick Start Guide

## 🚀 Services Actuellement Opérationnels

```bash
# 1. MySQL (Docker)
docker-compose up -d mysql
# → Port 3307

# 2. Event Service
cd services/event-service
SPRING_PROFILES_ACTIVE=mysql \
SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3307/ticketflow_event \
SPRING_DATASOURCE_USERNAME=ticketflow \
SPRING_DATASOURCE_PASSWORD=your_password \
EUREKA_CLIENT_ENABLED=false \
SPRING_CLOUD_CONFIG_ENABLED=false \
java -jar target/event-service-0.0.1-SNAPSHOT.jar
# → Port 8082
# → http://localhost:8082/swagger-ui/index.html

# 3. Payment Service
cd services/payment-service
SPRING_PROFILES_ACTIVE=mysql \
SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3307/ticketflow_payment \
SPRING_DATASOURCE_USERNAME=ticketflow \
SPRING_DATASOURCE_PASSWORD=your_password \
EUREKA_CLIENT_ENABLED=false \
SPRING_CLOUD_CONFIG_ENABLED=false \
SERVICES_BOOKING_SERVICE_URL=http://localhost:8083 \
java -jar target/payment-service-0.0.1-SNAPSHOT.jar
# → Port 8084
# → http://localhost:8084/swagger-ui/index.html

# 4. Angular Frontend
cd ticketflow-frontend
npm start
# → Port 4200
# → http://localhost:4200
```

## 📊 État des Services

| Service | Port | Status | Documentation |
|---------|------|--------|---------------|
| MySQL | 3307 | ✅ UP | - |
| Event Service | 8082 | ✅ UP | ANGULAR_INTEGRATION_STATUS.md |
| Payment Service | 8084 | ✅ UP | PAYMENT_SERVICE_COMPLETE.md |
| Angular | 4200 | ✅ UP | - |
| Booking Service | 8083 | 📦 Ready | - |
| Customer Service | 8081 | 📦 Ready | - |

## 🧪 Tests Rapides

```bash
# Event Service
curl http://localhost:8082/api/v1/categories | jq .

# Payment Service
curl http://localhost:8084/api/v1/payments/PAY-TEST-001 | jq .

# Angular
open http://localhost:4200
```

## 📚 Documentation Complète

- `SESSION_SUMMARY_24NOV2026.md` - Résumé complet de la session
- `PAYMENT_SERVICE_COMPLETE.md` - Payment Service détaillé
- `ANGULAR_INTEGRATION_STATUS.md` - État intégration frontend
- `CAHIER_DES_CHARGES_FINALISATION.md` - Spécifications projet

## 🎯 Avancement: 55%

- Backend: 4/7 services ✅
- Frontend: Phase A (Catalogue) ✅
- Tests: 51 tests (38 passés + 13 préparés)
