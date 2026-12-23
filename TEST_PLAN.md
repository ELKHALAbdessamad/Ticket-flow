# TicketFlow — Plan de Test Navigateur

**URL de Base**: http://localhost:4200/

---

## Lot 1 — INTERFACES PUBLIQUES (À tester dans Chrome)

### Test 1.1 — Accueil (HomeComponent)
- **Route**: `/`
- **Composant**: `src/app/pages/home/home.component.ts`
- **Actions**:
  1. Accédez à http://localhost:4200/
  2. Vérifiez affichage du logo, navigation, contenu
  3. Vérifiez responsive (redimensionner fenêtre)
  4. Vérifiez que les liens "Connexion" et "Inscription" existent

### Test 1.2 — Catalogue d'Événements
- **Route**: `/evenements`
- **Composant**: `src/app/pages/events/events.component.ts`
- **Actions**:
  1. Cliquez sur "Événements" ou allez à http://localhost:4200/evenements
  2. Vérifiez grille d'événements
  3. Testez filtres (catégorie, lieu, date, prix)
  4. Testez pagination
  5. Vérifiez rechargement responsive

### Test 1.3 — Détail Événement
- **Route**: `/events/:id`
- **Composant**: `src/app/components/event-detail/event-detail.component.ts`
- **Actions**:
  1. Cliquez sur une carte événement dans le catalogue
  2. Vérifiez affichage des détails (titre, description, prix, lieu, date)
  3. Vérifiez affichage des tarifs/catégories de billets
  4. Vérifiez bouton "Réserver" (si authentifié)
  5. Vérifiez bouton "Se connecter" (si non authentifié)

### Test 1.4 — Navigation
- **Points à Vérifier**:
  1. Header affiche toujours menu (Accueil, Événements, Connexion/Mon Compte)
  2. Footer affiche liens
  3. Logo retour à l'accueil
  4. Responsive mobile (< 768px)

### Test 1.5 — Authentification
- **Route Connexion**: `/connexion`
- **Route Inscription**: `/inscription`
- **Actions**:
  1. Allez à `/connexion`
  2. Vérifiez formulaire avec email, mot de passe
  3. Vérifiez bouton "Se connecter"
  4. Allez à `/inscription`
  5. Vérifiez formulaire (email, password, nom, prénom si présent)
  6. ⚠️ **Ne pas tester la soumission** (Keycloak non disponible)

### Test 1.6 — Console Navigateur
- **Actions**:
  1. Ouvrez les DevTools (F12)
  2. Allez à l'onglet "Console"
  3. Cherchez les ERREURS (en rouge)
  4. Allez à l'onglet "Network"
  5. Cherchez les requêtes en échec (statut 4xx, 5xx)
  6. Notez l'URL proxy des requêtes (doivent aller à `/api`)

---

## Lot 2 — CUSTOMER (Après Authentification)

### Test 2.1 — Mon Compte
- **Route**: `/compte`
- **Accès**: Authentifié (rôle CUSTOMER)
- **Actions**:
  1. Après connexion, cliquez sur "Mon Compte" ou allez à `/compte`
  2. Vérifiez affichage profil (nom, email)
  3. Testez modification profil si formulaire présent
  4. Testez sauvegarde

### Test 2.2 — Mes Réservations
- **Route**: `/reservations`
- **Composant**: `src/app/pages/bookings/bookings.component.ts`
- **Actions**:
  1. Allez à `/reservations`
  2. Vérifiez tableau de réservations (ou message "Aucune réservation")
  3. Vérifiez colonnes : Référence, Date, Statut, Montant
  4. Testez annulation si bouton présent
  5. Vérifiez mise à jour après action

### Test 2.3 — Mes Billets
- **Route**: `/billets`
- **Composant**: `src/app/pages/tickets/tickets.component.ts`
- **Actions**:
  1. Allez à `/billets`
  2. Vérifiez affichage des billets
  3. Vérifiez détails billet (numéro, QR code si présent)
  4. Testez téléchargement/impression si feature

### Test 2.4 — Checkout (Hors Ligne)
- **Route**: `/events/:id/checkout`
- **Composant**: `src/app/pages/checkout/checkout.component.ts`
- **Actions**:
  1. ⚠️ **Ne pas tester complet** (Payment Service non disponible)
  2. Vérifiez affichage formulaire réservation
  3. Vérifiez sélection quantité, catégorie
  4. Vérifiez calcul prix total

---

## Lot 3 — ORGANIZER (Rôle ORGANIZER)

### Test 3.1 — Dashboard Organisateur
- **Route**: `/organisateur`
- **Composant**: `src/app/pages/organizer/organizer-layout/organizer-layout.component.ts`
- **Sous-route**: `/organisateur` → Dashboard
- **Actions**:
  1. Se connecter avec compte ORGANIZER
  2. Allez à `/organisateur`
  3. Vérifiez affichage KPI (événements, réservations)
  4. Vérifiez menus (Événements, Réservations, Statistiques)

### Test 3.2 — Mes Événements
- **Route**: `/organisateur/evenements`
- **Composant**: `src/app/pages/organizer/event-list/event-list.component.ts`
- **Actions**:
  1. Allez à `/organisateur/evenements`
  2. Vérifiez liste événements (brouillons + publiés)
  3. Vérifiez boutons : Modifier, Publier, Fermer, Archiver
  4. Testez filtres par statut

### Test 3.3 — Créer Événement
- **Route**: `/organisateur/evenements/nouveau`
- **Composant**: `src/app/pages/organizer/event-form/event-form.component.ts`
- **Actions**:
  1. Allez à `/organisateur/evenements/nouveau`
  2. Vérifiez formulaire (titre, description, lieu, catégorie, date, capacité)
  3. Vérifiez section "Catégories de Billets"
  4. ⚠️ **Ne pas soumettre** (backend non disponible)
  5. Testez validation (champs requis affichent erreurs)

### Test 3.4 — Réservations Organisateur
- **Route**: `/organisateur/reservations`
- **Composant**: `src/app/pages/organizer/reservations/reservations.component.ts`
- **Actions**:
  1. Allez à `/organisateur/reservations`
  2. Vérifiez tableau réservations ou message vide
  3. Vérifiez colonnes : Référence, Date, Catégorie, Quantité, Total, Statut

### Test 3.5 — Statistiques
- **Route**: `/organisateur/statistiques`
- **Composant**: `src/app/pages/organizer/statistics/statistics.component.ts`
- **Actions**:
  1. Allez à `/organisateur/statistiques`
  2. Vérifiez affichage KPI
  3. Vérifiez graphique répartition réservations

---

## Lot 4 — ADMIN (Rôle ADMIN)

### Test 4.1 — Dashboard Admin
- **Route**: `/administration`
- **Composant**: `src/app/pages/admin/admin-layout/admin-layout.component.ts`
- **Actions**:
  1. Se connecter avec compte ADMIN
  2. Allez à `/administration`
  3. Vérifiez affichage KPI globaux
  4. Vérifiez menus (Utilisateurs, Événements, Catégories, Lieux, Supervision, Audit)

### Test 4.2 — Gestion Utilisateurs
- **Route**: `/administration/utilisateurs`
- **Composant**: `src/app/pages/admin/users/admin-users.component.ts`
- **Actions**:
  1. Allez à `/administration/utilisateurs`
  2. Vérifiez tableau utilisateurs
  3. Vérifiez colonnes : Email, Rôle, Statut (actif/inactif)
  4. Testez activation/désactivation si boutons présents

### Test 4.3 — Gestion Événements
- **Route**: `/administration/evenements`
- **Composant**: `src/app/pages/admin/events/admin-events.component.ts`
- **Actions**:
  1. Allez à `/administration/evenements`
  2. Vérifiez affichage tous les événements (tous statuts)
  3. Vérifiez filtres par statut
  4. Vérifiez colonnes

### Test 4.4 — Gestion Catégories
- **Route**: `/administration/categories`
- **Composant**: `src/app/pages/admin/categories/admin-categories.component.ts`
- **Actions**:
  1. Allez à `/administration/categories`
  2. Vérifiez liste catégories
  3. Vérifiez boutons CRUD

### Test 4.5 — Gestion Lieux
- **Route**: `/administration/lieux`
- **Composant**: `src/app/pages/admin/venues/admin-venues.component.ts`
- **Actions**:
  1. Allez à `/administration/lieux`
  2. Vérifiez liste lieux
  3. Vérifiez boutons CRUD

### Test 4.6 — Supervision Services
- **Route**: `/administration/supervision`
- **Composant**: `src/app/pages/admin/supervision/admin-supervision.component.ts`
- **Actions**:
  1. Allez à `/administration/supervision`
  2. Vérifiez liste services (MySQL, Kafka, Gateway, etc.)
  3. Vérifiez statut (UP/DOWN/UNKNOWN)
  4. Testez bouton Rafraîchir

### Test 4.7 — Journal Audit
- **Route**: `/administration/audit`
- **Composant**: `src/app/pages/admin/audit/admin-audit.component.ts`
- **Actions**:
  1. Allez à `/administration/audit`
  2. Vérifiez tableau audit logs
  3. Vérifiez colonnes : Timestamp, Action, Resource, User, Status
  4. Testez filtres

---

## Lot 5 — CHATBOT IA

### Test 5.1 — Interface Chatbot
- **Composant**: `src/app/components/chatbot/chatbot.component.ts`
- **Service**: `src/app/services/assistant.service.ts`
- **Actions**:
  1. Cherchez widget chatbot dans l'interface (coin bas-droit généralement)
  2. Testez ouverture/fermeture
  3. ⚠️ **Ne pas tester messages** (AI Assistant Service non disponible)

---

## Checklist de Conformité Générale

- [ ] Toutes les routes existent et chargent
- [ ] Pas d'erreurs rouges dans la console (sauf CORS si attendu)
- [ ] Responsive design (mobile, tablet, desktop)
- [ ] Design cohérent (couleurs prune #93216b, magenta #ffa3dc)
- [ ] Accessibilité basique (labels, alt text)
- [ ] Pas de liens cassés
- [ ] Navigation fluide

---

**Instructions Finales**:
1. Ouvrez http://localhost:4200 dans Chrome
2. Testez page par page selon ce plan
3. Notez toute anomalie (erreurs, affichage, navigation)
4. Mettez à jour VALIDATION_REPORT.md avec résultats

---

## Branche de finalisation

Pour identifier les vérifications encore nécessaires par rapport au PDF, voir [AUDIT_INITIAL.md](AUDIT_INITIAL.md) et [FINAL_REPORT.md](FINAL_REPORT.md).
