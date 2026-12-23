import { Routes } from '@angular/router';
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

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomeComponent, title: 'TicketFlow | Concerts et événements' },
  { path: 'evenements', title: 'Événements | TicketFlow', loadComponent: () => import('./pages/events/events.component').then(module => module.EventsComponent) },
  { path: 'events/:id/checkout', title: 'Réservation et paiement | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/checkout/checkout.component').then(module => module.CheckoutComponent) },
  { path: 'events/:id', title: 'Événement | TicketFlow', loadComponent: () => import('./components/event-detail/event-detail.component').then(module => module.EventDetailComponent) },
  { path: 'connexion', title: 'Se connecter | TicketFlow', loadComponent: loadAuth, data: { authMode: 'login' } },
  { path: 'inscription', title: 'Créer un compte | TicketFlow', loadComponent: loadAuth, data: { authMode: 'signup' } },
  { path: 'mot-de-passe-oublie', title: 'Mot de passe oublié | TicketFlow', loadComponent: loadAuth, data: { authMode: 'forgot' } },
  { path: 'compte', title: 'Mon compte | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/account/account.component').then(module => module.AccountComponent) },
  { path: 'reservations', title: 'Mes réservations | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/bookings/bookings.component').then(m => m.BookingsComponent) },
  { path: 'billets', title: 'Mes billets | TicketFlow', canActivate: [authGuard], loadComponent: () => import('./pages/tickets/tickets.component').then(m => m.TicketsComponent) },
  { 
    path: 'organisateur', 
    canActivate: [authGuard],
    loadComponent: () => import('./pages/organizer/organizer-layout/organizer-layout.component').then(m => m.OrganizerLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./pages/organizer/dashboard/organizer-dashboard.component').then(m => m.OrganizerDashboardComponent) },
      { path: 'evenements', loadComponent: () => import('./pages/organizer/event-list/event-list.component').then(m => m.EventListComponent) },
      { path: 'evenements/nouveau', title: 'Créer un événement | TicketFlow', loadComponent: () => import('./pages/organizer/event-form/event-form.component').then(m => m.EventFormComponent) },
      { path: 'evenements/:id/modifier', title: 'Modifier un événement | TicketFlow', loadComponent: () => import('./pages/organizer/event-form/event-form.component').then(m => m.EventFormComponent) },
      { path: 'reservations', title: 'Réservations | TicketFlow', loadComponent: () => import('./pages/organizer/reservations/reservations.component').then(m => m.ReservationsComponent) },
      { path: 'statistiques', title: 'Statistiques | TicketFlow', loadComponent: () => import('./pages/organizer/statistics/statistics.component').then(m => m.StatisticsComponent) },
    ]
  },
  { ...accessRoute('checkout', checkout), canActivate: [authGuard] },
  { ...accessRoute('billets', {
    title: 'Mes billets',
    description: 'Consultez les billets associés à vos réservations.',
    notice: 'Consultez les billets associés à vos réservations.'
  }), canActivate: [authGuard] },
  { ...accessRoute('organisateur', {
    title: 'Espace organisateur',
    description: 'Retrouvez vos événements et leur billetterie.',
    notice: 'Cet espace nécessite un accès organisateur.'
  }, ['ORGANIZER']), canActivate: [authGuard] },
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
