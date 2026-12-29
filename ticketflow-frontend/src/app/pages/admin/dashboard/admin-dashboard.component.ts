import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { EventService } from '../../../services/event.service';
import { AdminUsersService } from '../../../services/admin-users.service';
import { AdminOverviewResponse, AdminService, CurrencyAmount } from '../../../services/admin.service';

interface KPICard {
  label: string;
  value: string | number;
  detail?: string;
  color: 'prune' | 'magenta' | 'success' | 'warning';
}

interface RevenueReconciliationRow {
  currency: string;
  bookedAmount: number;
  paidAmount: number;
  difference: number;
  matched: boolean;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly usersService = inject(AdminUsersService);
  private readonly adminService = inject(AdminService);

  loading = false;
  error: string | null = null;

  totalUsers: number | string = 0;
  totalEvents = 0;
  publishedEvents = 0;
  draftEvents = 0;
  overview: AdminOverviewResponse | null = null;

  kpiCards: KPICard[] = [];
  businessCards: KPICard[] = [];
  reconciliationRows: RevenueReconciliationRow[] = [];

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;
    this.error = null;

    forkJoin({
      events: this.eventService.getAllAdminEventsForDashboard().pipe(catchError(() => of(null))),
      users: this.usersService.getKeycloakUsers(0, 1, '').pipe(catchError(() => of(null))),
      overview: this.adminService.getOverview().pipe(catchError(() => of(null)))
    }).subscribe(({ events, users, overview }) => {
      if (!events) {
        this.error = 'Erreur lors du chargement des événements.';
        this.loading = false;
        return;
      }
      this.totalEvents = events.length;
      this.publishedEvents = events.filter(event => event.status === 'PUBLISHED').length;
      this.draftEvents = events.filter(event => event.status === 'DRAFT').length;
      this.totalUsers = users ? users.totalElements : 'Indisponible';
      this.overview = overview;
      this.buildKPICards();
      this.buildReconciliation();
      this.loading = false;
    });
  }

  private buildKPICards(): void {
    this.kpiCards = [
      { label: 'Comptes utilisateurs', value: this.totalUsers, color: 'prune' },
      { label: 'Événements totaux', value: this.totalEvents, color: 'magenta' },
      { label: 'Événements publiés', value: this.publishedEvents, color: 'success' },
      { label: 'Brouillons', value: this.draftEvents, color: 'warning' }
    ];

    const cards: KPICard[] = [];
    if (this.overview?.bookings?.available) {
      cards.push(
        {
          label: 'Réservations confirmées',
          value: this.overview.bookings.confirmedBookings ?? 0,
          detail: `${this.overview.bookings.totalBookings ?? 0} au total · ${this.overview.bookings.pendingPaymentBookings ?? 0} en attente`,
          color: 'success'
        },
        {
          label: 'Places réservées',
          value: this.overview.bookings.confirmedPlaces ?? 0,
          detail: this.formatRevenue(this.overview.bookings.confirmedRevenue),
          color: 'prune'
        }
      );
    }
    if (this.overview?.payments?.available) {
      cards.push({
        label: 'Paiements réussis',
        value: this.overview.payments.successfulPayments ?? 0,
        detail: `${this.overview.payments.failedPayments ?? 0} échoué(s) · ${this.formatRevenue(this.overview.payments.successfulRevenue)}`,
        color: 'magenta'
      });
    }
    if (this.overview?.tickets?.available) {
      cards.push({
        label: 'Billets émis / utilisés',
        value: `${this.overview.tickets.totalTickets ?? 0}`,
        detail: `${this.overview.tickets.validatedTickets ?? 0} validé(s) · ${this.overview.tickets.issuedTickets ?? 0} actif(s) · ${this.overview.tickets.cancelledTickets ?? 0} annulé(s)`,
        color: 'warning'
      });
    }
    this.businessCards = cards;
  }

  private buildReconciliation(): void {
    this.reconciliationRows = [];
    if (!this.overview?.bookings?.available || !this.overview?.payments?.available) {
      return;
    }
    const booked = new Map<string, number>();
    const paid = new Map<string, number>();
    for (const item of this.overview.bookings.confirmedRevenue ?? []) {
      booked.set(item.currency, Math.round(Number(item.amount) * 100));
    }
    for (const item of this.overview.payments.successfulRevenue ?? []) {
      paid.set(item.currency, Math.round(Number(item.amount) * 100));
    }
    const currencies = Array.from(new Set([...booked.keys(), ...paid.keys()])).sort();
    this.reconciliationRows = currencies.map(currency => {
      const b = booked.get(currency) ?? 0;
      const p = paid.get(currency) ?? 0;
      const diff = p - b;
      return {
        currency,
        bookedAmount: b / 100,
        paidAmount: p / 100,
        difference: diff / 100,
        matched: diff === 0
      };
    });
  }

  formatCurrency(amount: number, currency = 'EUR'): string {
    try {
      return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);
    } catch {
      return `${Number(amount).toFixed(2)} ${currency}`;
    }
  }

  formatRevenue(items?: CurrencyAmount[]): string {
    if (!items?.length) return '0,00 €';
    return items.map(item => this.formatCurrency(Number(item.amount), item.currency || 'EUR')).join(' · ');
  }

  getPublicationRate(): number {
    if (this.totalEvents === 0) return 0;
    return Math.round((this.publishedEvents / this.totalEvents) * 100);
  }

  refresh(): void {
    this.loadDashboard();
  }
}
