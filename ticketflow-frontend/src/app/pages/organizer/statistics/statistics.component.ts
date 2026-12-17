import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { BookingService } from '../../../services/booking.service';

interface KPICard {
  label: string;
  value: string | number;
  unit?: string;
  icon?: string;
  color: 'prune' | 'magenta' | 'success' | 'warning';
}

@Component({
  selector: 'app-organizer-statistics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistics.component.html',
  styleUrls: ['./statistics.component.scss']
})
export class StatisticsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly bookingService = inject(BookingService);

  loading = false;
  error: string | null = null;

  // KPI data
  totalEvents = 0;
  publishedEvents = 0;
  draftEvents = 0;
  confirmedBookings = 0;
  soldTickets = 0;
  confirmedRevenue = 0;
  occupancyPercentage = 0;

  kpiCards: KPICard[] = [];
  chartData: any = null;

  ngOnInit() {
    this.loadStatistics();
  }

  loadStatistics() {
    this.loading = true;
    this.error = null;

    // Load events
    this.eventService.getMyEvents(0, 1000).subscribe({
      next: (page) => {
        const events = page.content || [];
        this.totalEvents = events.length;
        this.publishedEvents = events.filter((e: any) => e.status === 'PUBLISHED').length;
        this.draftEvents = events.filter((e: any) => e.status === 'DRAFT').length;

        // Calculate occupancy and other metrics from events
        this.calculateEventMetrics(events);

        // Load bookings for further analysis
        this.loadBookingsData();
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
      }
    });
  }

  private calculateEventMetrics(events: any[]) {
    let totalCapacity = 0;
    let totalSold = 0;

    events.forEach((event: any) => {
      if (event.ticketTiers && Array.isArray(event.ticketTiers)) {
        event.ticketTiers.forEach((tier: any) => {
          totalCapacity += tier.quantity || 0;
          totalSold += (tier.quantity || 0) - (tier.availableQuantity || 0);
        });
      }
    });

    if (totalCapacity > 0) {
      this.occupancyPercentage = Math.round((totalSold / totalCapacity) * 100);
    }
  }

  private loadBookingsData() {
    // For now, use an empty bookings array since listBookings doesn't exist
    // In production, this would fetch bookings from the organizer's events
    const bookings: any[] = [];
    
    // Filter to only confirmed bookings
    const confirmedBookings = bookings.filter((b: any) => b.status === 'CONFIRMED');
    this.confirmedBookings = confirmedBookings.length;

    // Calculate sold tickets and revenue
    this.soldTickets = 0;
    this.confirmedRevenue = 0;

    confirmedBookings.forEach((booking: any) => {
      if (booking.lines && Array.isArray(booking.lines)) {
        booking.lines.forEach((line: any) => {
          this.soldTickets += line.quantity || 0;
          this.confirmedRevenue += (line.quantity || 0) * (line.unitPrice || 0);
        });
      }
    });

    this.buildKPICards();
    this.buildChartData(bookings);
    this.loading = false;
  }

  private buildKPICards() {
    this.kpiCards = [
      {
        label: 'Événements totaux',
        value: this.totalEvents,
        color: 'prune'
      },
      {
        label: 'Événements publiés',
        value: this.publishedEvents,
        color: 'magenta'
      },
      {
        label: 'Brouillons',
        value: this.draftEvents,
        color: 'warning'
      },
      {
        label: 'Réservations confirmées',
        value: this.confirmedBookings,
        color: 'success'
      },
      {
        label: 'Billets vendus',
        value: this.soldTickets,
        color: 'prune'
      },
      {
        label: 'Chiffre d\'affaires confirmé (MAD)',
        value: this.confirmedRevenue.toFixed(2),
        unit: 'MAD',
        color: 'magenta'
      },
      {
        label: 'Taux d\'occupation',
        value: this.occupancyPercentage,
        unit: '%',
        color: 'success'
      }
    ];
  }

  private buildChartData(bookings: any[]) {
    // Group bookings by status for a simple chart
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
    this.loadStatistics();
  }

  getBarPercentage(value: number): number {
    if (!this.chartData || !this.chartData.values) return 0;
    
    const total = this.chartData.values.reduce((a: number, b: number) => a + b, 0);
    if (total === 0) return 0;
    
    return (value / total) * 100;
  }
}
