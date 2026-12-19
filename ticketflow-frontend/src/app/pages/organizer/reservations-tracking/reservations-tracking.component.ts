import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatBadgeModule } from '@angular/material/badge';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { interval, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

interface Booking {
  id: number;
  reference: string;
  eventTitle: string;
  customerName: string;
  customerEmail: string;
  quantity: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  bookingDate: Date;
  ticketTiers: TicketTierDetail[];
}

interface TicketTierDetail {
  name: string;
  quantity: number;
  price: number;
}

interface BookingStats {
  totalBookings: number;
  confirmedBookings: number;
  pendingBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
}

@Component({
  selector: 'app-reservations-tracking',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule,
    MatProgressBarModule,
    MatBadgeModule,
    MatSelectModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
    FormsModule
  ],
  templateUrl: './reservations-tracking.component.html',
  styleUrls: ['./reservations-tracking.component.scss']
})
export class ReservationsTrackingComponent implements OnInit, OnDestroy {
  bookings: Booking[] = [];
  filteredBookings: Booking[] = [];
  stats: BookingStats = {
    totalBookings: 0,
    confirmedBookings: 0,
    pendingBookings: 0,
    cancelledBookings: 0,
    totalRevenue: 0
  };

  displayedColumns: string[] = ['reference', 'eventTitle', 'customerName', 'quantity', 'totalAmount', 'status', 'bookingDate', 'actions'];
  isLoading = false;
  pageSize = 10;
  pageIndex = 0;
  sortBy = 'bookingDate';
  sortOrder: 'asc' | 'desc' = 'desc';
  statusFilter = 'ALL';
  eventFilter = '';
  autoRefreshInterval = 10000; // 10 secondes
  autoRefreshEnabled = true;

  private destroy$ = new Subject<void>();

  constructor(private eventService: EventService) {}

  ngOnInit(): void {
    this.loadBookings();
    this.setupAutoRefresh();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================================================================
  // DATA LOADING
  // ========================================================================

  loadBookings(): void {
    this.isLoading = true;
    this.eventService.getOrganizerBookings().subscribe({
      next: (data) => {
        this.bookings = data;
        this.stats = this.calculateStats(data);
        this.applyFiltersAndSort();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading bookings', err);
        this.isLoading = false;
      }
    });
  }

  setupAutoRefresh(): void {
    if (this.autoRefreshEnabled) {
      interval(this.autoRefreshInterval)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.loadBookings();
        });
    }
  }

  // ========================================================================
  // STATISTICS CALCULATION
  // ========================================================================

  calculateStats(bookings: Booking[]): BookingStats {
    return {
      totalBookings: bookings.length,
      confirmedBookings: bookings.filter(b => b.status === 'CONFIRMED').length,
      pendingBookings: bookings.filter(b => b.status === 'PENDING').length,
      cancelledBookings: bookings.filter(b => b.status === 'CANCELLED').length,
      totalRevenue: bookings
        .filter(b => b.status === 'CONFIRMED')
        .reduce((sum, b) => sum + b.totalAmount, 0)
    };
  }

  // ========================================================================
  // FILTERING & SORTING
  // ========================================================================

  applyFiltersAndSort(): void {
    let filtered = [...this.bookings];

    // Status filter
    if (this.statusFilter !== 'ALL') {
      filtered = filtered.filter(b => b.status === this.statusFilter);
    }

    // Event filter
    if (this.eventFilter) {
      filtered = filtered.filter(b =>
        b.eventTitle.toLowerCase().includes(this.eventFilter.toLowerCase())
      );
    }

    // Sort
    filtered.sort((a, b) => {
      let aVal: any = a[this.sortBy as keyof Booking];
      let bVal: any = b[this.sortBy as keyof Booking];

      if (aVal < bVal) return this.sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return this.sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    // Pagination
    const start = this.pageIndex * this.pageSize;
    this.filteredBookings = filtered.slice(start, start + this.pageSize);
  }

  onStatusFilterChange(status: string): void {
    this.statusFilter = status;
    this.pageIndex = 0;
    this.applyFiltersAndSort();
  }

  onEventFilterChange(event: any): void {
    this.eventFilter = event.target.value;
    this.pageIndex = 0;
    this.applyFiltersAndSort();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.applyFiltersAndSort();
  }

  onSortChange(sort: Sort): void {
    if (sort.active) {
      this.sortBy = sort.active;
      this.sortOrder = sort.direction as 'asc' | 'desc' || 'asc';
      this.pageIndex = 0;
      this.applyFiltersAndSort();
    }
  }

  // ========================================================================
  // ACTIONS
  // ========================================================================

  confirmBooking(booking: Booking): void {
    if (confirm(`Confirmer la réservation ${booking.reference}?`)) {
      this.eventService.confirmBooking(booking.id).subscribe({
        next: () => {
          booking.status = 'CONFIRMED';
          this.stats = this.calculateStats(this.bookings);
          alert('Réservation confirmée!');
        },
        error: (err) => console.error('Error confirming booking', err)
      });
    }
  }

  cancelBooking(booking: Booking): void {
    if (confirm(`Annuler la réservation ${booking.reference}?`)) {
      this.eventService.cancelBooking(booking.id).subscribe({
        next: () => {
          booking.status = 'CANCELLED';
          this.stats = this.calculateStats(this.bookings);
          alert('Réservation annulée!');
        },
        error: (err) => console.error('Error cancelling booking', err)
      });
    }
  }

  exportToCSV(): void {
    const csv = this.convertToCSV(this.filteredBookings);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reservations-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  }

  private convertToCSV(data: Booking[]): string {
    const headers = ['Référence', 'Événement', 'Client', 'Email', 'Quantité', 'Montant', 'Statut', 'Date'];
    const rows = data.map(b => [
      b.reference,
      b.eventTitle,
      b.customerName,
      b.customerEmail,
      b.quantity,
      b.totalAmount,
      b.status,
      new Date(b.bookingDate).toLocaleDateString()
    ]);

    return [
      headers.join(','),
      ...rows.map(r => r.map(cell => `"${cell}"`).join(','))
    ].join('\n');
  }

  toggleAutoRefresh(): void {
    this.autoRefreshEnabled = !this.autoRefreshEnabled;
    if (this.autoRefreshEnabled) {
      this.setupAutoRefresh();
    }
  }

  refreshNow(): void {
    this.loadBookings();
  }

  getStatusColor(status: string): string {
    const colorMap: { [key: string]: string } = {
      'PENDING': '#FFC107',
      'CONFIRMED': '#4CAF50',
      'CANCELLED': '#F44336'
    };
    return colorMap[status] || '#999';
  }
}
