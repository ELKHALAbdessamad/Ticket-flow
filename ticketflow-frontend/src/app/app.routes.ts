import { ActivatedRouteSnapshot, Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth/auth.service';
import { HomeComponent } from './pages/home/home.component';
import type { AccessPage } from './pages/access/access.component';
import { authGuard } from './auth/auth.guard';
import { adminGuard } from './auth/admin.guard';

const loadAccess = () => import('./pages/access/access.component').then(module => module.AccessComponent);
const loadAuth = () => import('./pages/auth/auth-redirect.component').then(module => module.AuthRedirectComponent);

function accessRoute(path: string, page: AccessPage, roles: string[] = []): Routes[number] {
  return { path, title: `${page.title} | TicketFlow`, loadComponent: loadAccess, data: { page, ...(roles.length ? { roles } : {}) } };
}

const checkout: AccessPage = {
  title: 'Réservation et paiement',
  description: 'Confirmez la disponibilité de vos places avant de régler votre commande.',
  notice: 'Le service de réservation et de paiement est indisponible. Vous pouvez consulter les tarifs dans le catalogue.'
};

const entryAgentOnlyRedirect = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.initialize();
  return auth.workspace === 'ENTRY_AGENT' ? router.parseUrl('/controle-entrees') : true;
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomeComponent, canActivate: [entryAgentOnlyRedirect], title: 'TicketFlow | Concerts et événements' },
  { path: 'evenements', canActivate: [entryAgentOnlyRedirect], title: 'Événements | TicketFlow', loadComponent: () => import('./pages/events/events.component').then(module => module.EventsComponent) },
  { path: 'agenda', canActivate: [entryAgentOnlyRedirect], title: 'Agenda | TicketFlow', loadComponent: () => import('./pages/agenda/agenda.component').then(module => module.AgendaComponent) },
  { path: 'carte', canActivate: [entryAgentOnlyRedirect], title: 'Carte des événements | TicketFlow', loadComponent: () => import('./pages/map/map-page.component').then(m => m.MapPageComponent) },
  { path: 'favoris', canActivate: [entryAgentOnlyRedirect, authGuard], title: 'Mes favoris | TicketFlow', loadComponent: () => import('./pages/favorites/favorites-page.component').then(m => m.FavoritesPageComponent) },
  { path: 'organisateurs/:id', canActivate: [entryAgentOnlyRedirect], title: 'Organisateur | TicketFlow', loadComponent: () => import('./pages/organizer-public/organizer-public.component').then(m => m.OrganizerPublicComponent) },
  { path: 'a-propos', title: 'À propos | TicketFlow', data: { slug: 'a-propos' }, loadComponent: () => import('./pages/info/info-page.component').then(m => m.InfoPageComponent) },
  { path: 'contact', title: 'Contact | TicketFlow', data: { slug: 'contact' }, loadComponent: () => import('./pages/info/info-page.component').then(m => m.InfoPageComponent) },
  { path: 'conditions', title: 'Conditions d’utilisation | TicketFlow', data: { slug: 'conditions' }, loadComponent: () => import('./pages/info/info-page.component').then(m => m.InfoPageComponent) },
  { path: 'confidentialite', title: 'Confidentialité | TicketFlow', data: { slug: 'confidentialite' }, loadComponent: () => import('./pages/info/info-page.component').then(m => m.InfoPageComponent) },
  { path: 'events/:id/checkout', data: { customerOnly: true }, title: 'Réservation et paiement | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/checkout/checkout.component').then(module => module.CheckoutComponent) },
  { path: 'events/:id', canActivate: [entryAgentOnlyRedirect], title: 'Événement | TicketFlow', loadComponent: () => import('./components/event-detail/event-detail.component').then(module => module.EventDetailComponent) },
  { path: 'connexion', title: 'Se connecter | TicketFlow', loadComponent: loadAuth, data: { authMode: 'login' } },
  { path: 'inscription', title: 'Créer un compte | TicketFlow', loadComponent: loadAuth, data: { authMode: 'signup' } },
  { path: 'mot-de-passe-oublie', title: 'Mot de passe oublié | TicketFlow', loadComponent: loadAuth, data: { authMode: 'forgot' } },
  {
    path: 'apres-connexion',
    component: HomeComponent,
    canActivate: [async (route: ActivatedRouteSnapshot) => {
      const auth = inject(AuthService);
      const router = inject(Router);
      await auth.initialize();
      const returnTo = route.queryParamMap.get('retour');
      if (auth.workspace === 'CUSTOMER' && returnTo && /^\/events\/\d+\/checkout(?:\?|$)/.test(returnTo)) {
        return router.parseUrl(returnTo);
      }
      return router.parseUrl(auth.workspacePath);
    }]
  },
  { path: 'compte/securite', title: 'Sécurité du compte | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/account/account-security.component').then(m => m.AccountSecurityComponent) },
  { path: 'compte', title: 'Mon compte | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/account/account.component').then(module => module.AccountComponent) },
  { path: 'reservations', data: { customerOnly: true }, title: 'Mes réservations | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/bookings/bookings.component').then(m => m.BookingsComponent) },
  { path: 'billets/:id/transfert', data: { customerOnly: true }, title: 'Transfert & QR dynamique | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/tickets/ticket-transfer.component').then(m => m.TicketTransferComponent) },
  { path: 'billets', data: { customerOnly: true }, title: 'Mes billets | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/tickets/tickets.component').then(m => m.TicketsComponent) },
  { path: 'controle-entrees', data: { roles: ['ORGANIZER', 'ENTRY_AGENT'] }, title: 'Contrôle des entrées | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/organizer/entry/entry.component').then(m => m.EntryComponent) },
  { path: 'support', data: { roles: ['SUPPORT', 'ADMIN'] }, title: 'Support client | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/support/support-dashboard.component').then(m => m.SupportDashboardComponent) },
  { path: 'aide', title: 'Aide & Support | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/support/customer-help.component').then(m => m.CustomerHelpComponent) },
  { 
    path: 'organizer',
    canActivate: [authGuard],
    data: { roles: ['ORGANIZER'] },
    loadComponent: () => import('./pages/organizer/organizer-layout/organizer-layout.component').then(m => m.OrganizerLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./pages/organizer/organizer-dashboard/organizer-dashboard.component').then(m => m.OrganizerDashboardComponent) },
      { path: 'dashboard', loadComponent: () => import('./pages/organizer/organizer-dashboard/organizer-dashboard.component').then(m => m.OrganizerDashboardComponent) },
      { path: 'my-events', loadComponent: () => import('./pages/organizer/event-list/event-list.component').then(m => m.EventListComponent) },
      { path: 'event-form', title: 'Créer un événement | TicketFlow', loadComponent: () => import('./pages/organizer/event-form/event-form.component').then(m => m.EventFormComponent) },
      { path: 'event-form/:id', title: 'Modifier un événement | TicketFlow', loadComponent: () => import('./pages/organizer/event-form/event-form.component').then(m => m.EventFormComponent) },
      { path: 'event-detail/:id', title: 'Détails | TicketFlow', loadComponent: () => import('./pages/organizer/event-detail/event-detail.component').then(m => m.EventDetailComponent) },
      { path: 'reservations', title: 'Réservations | TicketFlow', loadComponent: () => import('./pages/organizer/reservations/reservations.component').then(m => m.ReservationsComponent) },
      { path: 'participants', title: 'Participants | TicketFlow', loadComponent: () => import('./pages/organizer/participants/participants.component').then(m => m.OrganizerParticipantsComponent) },
      { path: 'promos', title: 'Codes promo | TicketFlow', loadComponent: () => import('./pages/organizer/promos/promos.component').then(m => m.OrganizerPromosComponent) },
      { path: 'annonces', title: 'Annonces | TicketFlow', loadComponent: () => import('./pages/organizer/announcements/announcements.component').then(m => m.OrganizerAnnouncementsComponent) },
      { path: 'live', title: 'Jour J Live | TicketFlow', loadComponent: () => import('./pages/organizer/live/live-war-room.component').then(m => m.LiveWarRoomComponent) },
      { path: 'entrees', title: 'Contrôle des entrées | TicketFlow', loadComponent: () => import('./pages/organizer/entry/entry.component').then(m => m.EntryComponent) },
      { path: 'statistics', title: 'Statistiques | TicketFlow', loadComponent: () => import('./pages/organizer/statistics/statistics.component').then(m => m.StatisticsComponent) },
      { path: 'profile', redirectTo: '/compte', pathMatch: 'full' },
    ]
  },
  { ...accessRoute('checkout', checkout), canActivate: [entryAgentOnlyRedirect, authGuard] },
  { path: 'organisateur/evenements/nouveau', redirectTo: 'organizer/event-form', pathMatch: 'full' },
  { path: 'organisateur/evenements/:id/modifier', redirectTo: 'organizer/event-form/:id', pathMatch: 'full' },
  { path: 'organisateur/evenements', redirectTo: 'organizer/my-events', pathMatch: 'full' },
  { path: 'organisateur/reservations', redirectTo: 'organizer/reservations', pathMatch: 'full' },
  { path: 'organisateur/statistiques', redirectTo: 'organizer/statistics', pathMatch: 'full' },
  { path: 'organisateur', redirectTo: 'organizer', pathMatch: 'full' },
  {
    path: 'administration',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/admin-layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./pages/admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
      { path: 'utilisateurs', title: 'Utilisateurs | TicketFlow', loadComponent: () => import('./pages/admin/users/admin-users.component').then(m => m.AdminUsersComponent) },
      { path: 'evenements', title: 'Événements | TicketFlow', loadComponent: () => import('./pages/admin/events/admin-events.component').then(m => m.AdminEventsComponent) },
      { path: 'categories', title: 'Catégories | TicketFlow', loadComponent: () => import('./pages/admin/categories/admin-categories.component').then(m => m.AdminCategoriesComponent) },
      { path: 'lieux', title: 'Lieux | TicketFlow', loadComponent: () => import('./pages/admin/venues/admin-venues.component').then(m => m.AdminVenuesComponent) },
      { path: 'supervision', title: 'Supervision | TicketFlow', loadComponent: () => import('./pages/admin/supervision/admin-supervision.component').then(m => m.AdminSupervisionComponent) },
      { path: 'moderation', title: 'Modération | TicketFlow', loadComponent: () => import('./pages/admin/moderation/admin-moderation.component').then(m => m.AdminModerationComponent) },
      { path: 'audit', title: 'Journal d\'audit | TicketFlow', loadComponent: () => import('./pages/admin/audit/admin-audit.component').then(m => m.AdminAuditComponent) },
    ]
  },
  { ...accessRoute('administration-disabled', {
    title: 'Administration',
    description: 'Accédez à la gestion de TicketFlow.',
    notice: 'Cet espace nécessite un accès administrateur.'
  }, ['ADMIN']), canActivate: [authGuard] },
  { path: '**', redirectTo: '' }
];
