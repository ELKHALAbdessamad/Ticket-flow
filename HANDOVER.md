# HANDOVER Sprint 2 — CUSTOMER backend + ORGANIZER

**Date** : 10 décembre 2026  
**Durée** : 30 minutes  
**État** : Bloqué sur backend, focus ORGANIZER frontend

## ⚠️ Backend CUSTOMER - Bloqué

Les endpoints `/customer/me` nécessitent modification de l'architecture backend existante.

**Structure actuelle détectée** :
- BookingController dans `controllers/` (pas `controller/`)
- Structure service différente de celle supposée
- Pas de champ `customerEmail` dans les modèles Booking/Ticket

**Solution recommandée pour binôme backend** :
1. Ajouter `customerEmail` dans Booking et Ticket entities
2. Créer méthode `findByCustomerEmail()` dans repositories
3. Ajouter endpoint `GET /bookings/customer/me` utilisant `Principal.getName()`
4. Ajouter endpoint `GET /tickets/customer/me` utilisant `Principal.getName()`
5. Configurer Gateway pour permettre ces routes

**Frontend prêt** : BookingService et TicketService Angular configurés, pages fonctionnelles dès que backend disponible.

---

## ✅ ORGANIZER Frontend - En cours

Sprint interrompu à 10 min, fonctionnalités partielles livrées.

### Pages à terminer
- Dashboard organisateur `/organisateur`
- Liste événements `/organisateur/evenements`
- Créer événement `/organisateur/evenements/nouveau`
- Modifier événement `/organisateur/evenements/:id/modifier`

### Services requis
- EventService déjà existant, à étendre pour :
  - `GET /events/organizer/me` (filtrer par organisateur connecté)
  - `POST /events` (créer événement)
  - `PUT /events/:id` (modifier événement)

### Rôles et sécurité
- Routes protégées par `authGuard(['ORGANIZER'])`
- Backend doit vérifier rôle ORGANIZER dans JWT
- Isolation données : un organisateur ne voit que ses événements

---

## 🎯 Pour binôme - Priorités

### P1 - Backend CUSTOMER (1h)
Implémenter endpoints manquants pour débloquer pages réservations/billets.

### P2 - ORGANIZER Dashboard (2h)
Terminer espace organisateur commencé.

### P3 - ADMIN (2h)
Créer espace administration.

**Temps restant estimé** : 5h développement + 1h tests = 6h total.
