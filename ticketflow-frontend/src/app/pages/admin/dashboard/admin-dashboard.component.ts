import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { BookingService } from '../../../services/booking.service';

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

  loading = false;
  error: string | null = null;

  // Global KPI data
  totalCustomers = 0;
  totalEvents = 0;
  publishedEvents = 0;
  draftEvents = 0;
  confirmedBookings = 0;
  issuedTickets = 0;
  confirmedRevenue = 0;

  kpiCards: KPICard[] = [];
  chartData: any = null;

  ngOnInit() {
    this.loadDashboard();
  }

  loadDashboard() {
    this.loading = true;
    this.error = null;

    // Load all events (global view, using admin endpoint)
    this.eventService.getAdminAllEvents(0, 1000).subscribe({
      next: (page) => {
        const events = page.content || [];
        this.totalEvents = page.totalElements || events.length;
        this.publishedEvents = events.filter((e: any) => e.status === 'PUBLISHED').length;
        this.draftEvents = events.filter((e: any) => e.status === 'DRAFT').length;

        // Load bookings for further analysis
        this.loadBookingsData();
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
      }
    });
  }

  private loadBookingsData() {
    this.bookingService.listBookings(0, 1000).subscribe({
      next: (page) => {
        const bookings = page.content || [];

        // Filter to confirmed bookings
        const confirmedBookings = bookings.filter((b: any) => b.status === 'CONFIRMED');
        this.confirmedBookings = confirmedBookings.length;

        // Calculate issued tickets and revenue
        this.issuedTickets = 0;
        this.confirmedRevenue = 0;

        const uniqueCustomers = new Set<number>();

        confirmedBookings.forEach((booking: any) => {
          if (booking.customerId) {
            uniqueCustomers.add(booking.customerId);
          }
          if (booking.lines && Array.isArray(booking.lines)) {
            booking.lines.forEach((line: any) => {
              this.issuedTickets += line.quantity || 0;
              this.confirmedRevenue += (line.quantity || 0) * (line.unitPrice || 0);
            });
          }
        });

        this.totalCustomers = uniqueCustomers.size;

        this.buildKPICards();
        this.buildChartData(bookings);
        this.loading = false;
      },
      error: () => {
        this.error = 'Erreur lors du chargement des réservations';
        this.loading = false;
      }
    });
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
        value: this.confirmedRevenue.toFixed(2),
        unit: 'MAD',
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

  getTotalAmount(value: number): string {
    return value.toLocaleString('fr-MA', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  refresh() {
    this.loadDashboard();
  }
}
