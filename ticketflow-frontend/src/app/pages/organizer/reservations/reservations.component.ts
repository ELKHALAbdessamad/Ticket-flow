import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { BookingService, OrganizerBookingRow } from '../../../services/booking.service';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-organizer-reservations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reservations.component.html',
  styleUrls: ['./reservations.component.scss']
})
export class ReservationsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly bookingService = inject(BookingService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  reservations: OrganizerBookingRow[] = [];
  events: { id: number; title: string }[] = [];
  loading = false;
  error: string | null = null;
  currentPage = 0;
  readonly pageSize = 20;
  totalElements = 0;
  selectedEventId: number | null = null;
  selectedStatus: string | null = null;
  lastUpdated: Date | null = null;

  ngOnInit(): void {
    this.eventService.getMyEvents(0, 100).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => this.events = page.content,
      error: () => this.error = 'Impossible de charger vos événements.'
    });
  }

  loadReservations(page = 0): void {
    this.request?.unsubscribe();
    this.error = null;
    this.reservations = [];
    this.totalElements = 0;
    this.lastUpdated = null;
    if (this.selectedEventId === null) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.request = this.bookingService.getOrganizerBookings(
      this.selectedEventId, this.selectedStatus, page, this.pageSize
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.reservations = response.content;
        this.totalElements = response.totalElements;
        this.currentPage = page;
        this.lastUpdated = new Date();
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger les réservations de cet événement.';
        this.loading = false;
      }
    });
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      CONFIRMED: 'Confirmée', PENDING_PAYMENT: 'En attente de paiement',
      CANCELLED: 'Annulée', EXPIRED: 'Expirée', PAYMENT_FAILED: 'Paiement échoué'
    };
    return labels[status] ?? status;
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      CONFIRMED: 'status-confirmed', PENDING_PAYMENT: 'status-pending', CANCELLED: 'status-cancelled'
    };
    return classes[status] ?? 'status-unknown';
  }

  get hasPreviousPage(): boolean { return this.currentPage > 0; }
  get hasNextPage(): boolean { return (this.currentPage + 1) * this.pageSize < this.totalElements; }
  previousPage(): void { if (this.hasPreviousPage) this.loadReservations(this.currentPage - 1); }
  nextPage(): void { if (this.hasNextPage) this.loadReservations(this.currentPage + 1); }
}
