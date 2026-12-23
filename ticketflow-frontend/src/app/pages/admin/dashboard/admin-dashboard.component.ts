import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { BookingService } from '../../../services/booking.service';
import { AdminUsersService } from '../../../services/admin-users.service';

interface KPICard {
  label: string;
  value: string | number;
  unit?: string;
  color: 'prune' | 'magenta' | 'success' | 'warning';
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly bookingService = inject(BookingService);
  private readonly usersService = inject(AdminUsersService);

  loading = false;
  error: string | null = null;

  // Global KPI data
  totalCustomers: number = 0;
  totalEvents: number = 0;
  publishedEvents: number = 0;
  draftEvents: number = 0;
  confirmedBookings: number = 0;
  issuedTickets: number = 0;
  confirmedRevenue: string | number = '0.00';

  kpiCards: KPICard[] = [];
  chartData: any = null;

  ngOnInit() {
    this.loadDashboard();
  }

  loadDashboard() {
    this.loading = true;
    this.error = null;

    // Charger les événements (toutes les pages)
    this.eventService.getAllAdminEventsForDashboard().subscribe({
      next: (events) => {
        const eventList = events || [];
        this.totalEvents = eventList.length;
        this.publishedEvents = eventList.filter((e: any) => e.status === 'PUBLISHED').length;
        this.draftEvents = eventList.filter((e: any) => e.status === 'DRAFT').length;

        // Charger les utilisateurs réels
        this.loadCustomersData();
        // Charger les réservations
        this.loadBookingsData();
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
      }
    });
  }

  private loadCustomersData() {
    this.usersService.getUsers(0, 999).subscribe({
      next: (page) => {
        this.totalCustomers = page.totalElements || 0;
        this.buildKPICards();
      },
      error: () => {
        this.totalCustomers = 0;
        this.buildKPICards();
      }
    });
  }

  private loadBookingsData() {
    // For now, initialize with empty data since bookings data would require
    // a service method that fetches all bookings across organizers
    const bookings: any[] = [];
    
    const confirmedBookings = bookings.filter((b: any) => b.status === 'CONFIRMED');
    this.confirmedBookings = confirmedBookings.length;

    let issuedTickets = 0;
    let confirmedRevenue = 0;

    confirmedBookings.forEach((booking: any) => {
      if (booking.lines && Array.isArray(booking.lines)) {
        booking.lines.forEach((line: any) => {
          issuedTickets += line.quantity || 0;
          confirmedRevenue += (line.quantity || 0) * (line.unitPrice || 0);
        });
      }
    });

    this.issuedTickets = issuedTickets;
    this.confirmedRevenue = confirmedRevenue.toFixed(2);

    this.buildKPICards();
    this.buildChartData(bookings);
    this.loading = false;
  }

  private buildKPICards() {
    this.kpiCards = [
      {
        label: 'Clients totaux',
        value: this.totalCustomers,
        color: 'prune'
      },
      {
        label: 'Événements totaux',
        value: this.totalEvents,
        color: 'magenta'
      },
      {
        label: 'Événements publiés',
        value: this.publishedEvents,
        color: 'success'
      },
      {
        label: 'Brouillons',
        value: this.draftEvents,
        color: 'warning'
      },
      {
        label: 'Réservations confirmées',
        value: this.confirmedBookings,
        color: 'prune'
      },
      {
        label: 'Billets émis',
        value: this.issuedTickets,
        color: 'magenta'
      },
      {
        label: 'Chiffre d\'affaires confirmé (MAD)',
        value: this.confirmedRevenue,
        unit: typeof this.confirmedRevenue === 'number' ? 'MAD' : '',
        color: 'success'
      }
    ];
  }

  private buildChartData(bookings: any[]) {
    const statusCounts = {
      CONFIRMED: 0,
      PENDING: 0,
      CANCELLED: 0
    };

    bookings.forEach((booking: any) => {
      const status = booking.status || 'UNKNOWN';
      if (status in statusCounts) {
        statusCounts[status as keyof typeof statusCounts]++;
      }
    });

    this.chartData = {
      labels: ['Confirmées', 'En attente', 'Annulées'],
      values: [statusCounts.CONFIRMED, statusCounts.PENDING, statusCounts.CANCELLED],
      colors: ['#4caf50', '#ff9800', '#f44336']
    };
  }

  getPublicationRate(): number {
    if (this.totalEvents === 0) return 0;
    return Math.round(((this.publishedEvents as number) / (this.totalEvents as number)) * 100);
  }

  getBarPercentage(value: number): number {
    if (!this.chartData || !this.chartData.values) return 0;
    
    const total = this.chartData.values.reduce((a: number, b: number) => a + b, 0);
    if (total === 0) return 0;
    
    return (value / total) * 100;
  }

  getTotalAmount(value: number | string): string {
    if (typeof value === 'string') return value;
    return value.toLocaleString('fr-MA', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  refresh() {
    this.loadDashboard();
  }
}
