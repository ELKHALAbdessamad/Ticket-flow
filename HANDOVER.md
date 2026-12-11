# TicketFlow Sprint 7 Handover

## Overview
Backend authorization framework completed. Event service now enforces ownership checks for all organizer operations. Backend fully supports dynamic ticket tier management with authorization.

## What Was Done

### Backend Security Implementation
- Event entity now tracks `ownerId` (Long field, database column added via Flyway V2)
- All management operations (create, update, delete events/tiers) validate ownership
- New `AuthorizationService` extracts user principal and enforces ownership rules
- Tests updated and passing (7/7)

### APIs Ready for Frontend
```
# Event Management
POST   /api/v1/events                                - Create event (authenticated)
PUT    /api/v1/events/{id}                           - Update event (owner only)
DELETE /api/v1/events/{id}                           - Delete event (owner only)
PATCH  /api/v1/events/{id}/publish                   - Publish (owner only)
PATCH  /api/v1/events/{id}/close                     - Close (owner only)
PATCH  /api/v1/events/{id}/cancel                    - Cancel (owner only)
GET    /api/v1/management/events/{id}                - Get event details (owner only)
GET    /api/v1/internal/events/{id}                  - Get event (internal, owner only)

# Ticket Tier Management
POST   /api/v1/events/{eventId}/ticket-tiers         - Add tier (owner only)
PUT    /api/v1/ticket-tiers/{id}                     - Update tier (owner only)
DELETE /api/v1/ticket-tiers/{id}                     - Delete tier (owner only)
GET    /api/v1/internal/events/{eventId}/ticket-tiers - List tiers (owner only) [NEW]
GET    /api/v1/internal/events/{eventId}/ticket-tiers/{tierId} - Get tier (owner only)

# Public APIs (No Auth)
GET    /api/v1/events                                - Search published events
GET    /api/v1/events/{id}                           - Get published event
```

## Authorization Behavior

### Current (Development)
- SecurityConfig set to `permitAll()` for testing
- AuthorizationService uses anonymous principal with default user ID = 1L
- Ownership checks still enforced in service layer

### For Production
- Change SecurityConfig to enforce authentication
- Replace anonymous principal handling with real JWT extraction
- Update error responses (BusinessException → HTTP 403)

## Database Changes
- File: `services/event-service/src/main/resources/db/migration/V2__Add_event_owner.sql`
- Adds `owner_id BIGINT NOT NULL DEFAULT 0` to events table
- Default 0 means "owner unknown" - consider these for manual review

## Frontend Prerequisites

### For EventFormComponent
- Use GET `/api/v1/internal/events/{eventId}/ticket-tiers` to load existing tiers
- Use FormArray for dynamic tier list management
- Display: name, description, price (MAD), quantity, salesStartDate, salesEndDate
- Endpoints support all CRUD operations with authorization

### For Organizer Dashboard (/organisateur/evenements)
- GET `/api/v1/management/events/{id}` returns event with owner verification
- Display events, prices, capacities per organizer
- Event state machine:
  - DRAFT → (publish) → PUBLISHED → (close) → CLOSED
  - DRAFT/PUBLISHED → (cancel) → CANCELLED
- Restrict actions based on current state

## Known Limitations

1. **No Real Authentication**
   - Anonymous users still allowed (defaults to user 1L)
   - To fix: Add JWT extraction in AuthorizationService.getCurrentUserId()

2. **No ADMIN Role Enforcement**
   - SecurityConfig permissive (permitAll)
   - To fix: Add `.requestMatchers(...).hasRole("ADMIN")` rules

3. **HTTP Status Mapping**
   - Ownership violations return 400 (bad request) via BusinessException
   - Should return 403 (forbidden)
   - To fix: Create @ExceptionHandler for BusinessException mapping

4. **No Frontend**
   - Sprint mentions EventFormComponent but no Angular app exists
   - Recommendation: Create angular-app/ directory with new Angular CLI project

## Testing Checklist
- ✅ 7/7 Backend tests pass
- ✅ Ownership isolation enforced (test with userId 1L and userId 2L)
- ✅ Flyway migrations applied
- ⚠️ Frontend tests: N/A (no frontend yet)
- ⚠️ Authentication tests: Deferred (use development defaults)
- ⚠️ ADMIN tests: Deferred (SecurityConfig permissive)

## Files Modified
```
services/event-service/
  ├── pom.xml (added spring-security, flyway)
  ├── src/main/java/
  │   ├── config/SecurityConfig.java [NEW]
  │   ├── security/AuthorizationService.java [NEW]
  │   ├── entities/Event.java (+ownerId field)
  │   ├── service/EventService.java (ownership checks)
  │   ├── service/TicketTierService.java (ownership checks, +constructor param)
  │   └── controllers/TicketTierController.java (+internal list endpoint)
  ├── src/test/java/
  │   ├── controllers/EventControllerTest.java (auth context)
  │   ├── entities/EventTest.java (ownerId param)
  │   └── service/EventServiceTest.java (mocked AuthService)
  └── src/main/resources/db/migration/
      └── V2__Add_event_owner.sql [NEW]
```

## Commits
1. `Phase 1: Backend security - Add ownership, authorization checks, Flyway migration`
2. `Phase 2: Ticket Tier Authorization - Add ownership checks and management endpoint`
3. `Sprint 7 handover documentation` (this commit)

## Recommendations for Next Sprint

1. **Create Frontend**
   - Set up Angular app with EventFormComponent
   - Implement organizer dashboard

2. **Enhance Security**
   - Integrate real authentication (JWT/OAuth)
   - Add ADMIN role enforcement
   - Implement proper HTTP status mapping

3. **Add More Tests**
   - Integration tests with real auth
   - Multi-organizer isolation tests
   - Frontend E2E tests

4. **Monitor**
   - Ownership checks work for multi-tenant isolation
   - Database constraints enforce referential integrity
   - Flyway migrations apply cleanly
