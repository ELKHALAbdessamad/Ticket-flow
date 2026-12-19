import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Subscription, expand, reduce } from 'rxjs';
import { Event } from '../../../models/event.model';
import { BookingService, OrganizerBookingRow } from '../../../services/booking.service';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-organizer-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './statistics.component.html',
  styleUrls: ['./statistics.component.scss']
})
export class StatisticsComponent implements OnInit {
  private readonly eventsApi = inject(EventService);
  private readonly bookings = inject(BookingService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  events: Event[] = [];
  eventId: number | null = null;
  loading = false;
  error: string | null = null;
  updatedAt: Date | null = null;
  confirmedCount = 0;
  pendingCount = 0;
  confirmedPlaces = 0;
  pendingPlaces = 0;
  offeredPlaces = 0;
  totals: { currency: string; amount: number }[] = [];

  ngOnInit(): void {
    this.eventsApi.getMyEvents(0, 100).pipe(
      expand((response, page) => page + 1 < response.totalPages
        ? this.eventsApi.getMyEvents(page + 1, 100) : EMPTY),
      reduce((events, response) => events.concat(response.content), [] as Event[]),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: events => this.events = events,
      error: () => this.error = 'Impossible de charger vos événements.'
    });
  }

  refresh(): void {
    this.request?.unsubscribe();
    this.error = null;
    this.updatedAt = null;
    const event = this.events.find(item => item.id === this.eventId);
    if (!event) {
      this.loading = false;
      return;
    }
    this.loading = true;
    const readPage = (page: number) => this.bookings.getOrganizerBookings(event.id, null, page, 100);
    this.request = readPage(0).pipe(
      expand((response, page) => page + 1 < response.totalPages ? readPage(page + 1) : EMPTY),
      reduce((rows, response) => rows.concat(response.content), [] as OrganizerBookingRow[]),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: rows => {
        this.apply(rows, (event.ticketTiers ?? []).reduce((total, tier) => total + tier.quantity, 0));
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de calculer les statistiques de cet événement.';
        this.loading = false;
      }
    });
  }

  private apply(rows: OrganizerBookingRow[], offeredPlaces: number): void {
    const confirmed = rows.filter(row => row.status === 'CONFIRMED');
    const pending = rows.filter(row => row.status === 'PENDING_PAYMENT');
    const totals = new Map<string, number>();
    for (const row of confirmed) {
      totals.set(row.currency, (totals.get(row.currency) ?? 0) + Math.round(row.totalAmount * 100));
    }
    this.confirmedCount = confirmed.length;
    this.pendingCount = pending.length;
    this.confirmedPlaces = confirmed.reduce((sum, row) => sum + row.quantity, 0);
    this.pendingPlaces = pending.reduce((sum, row) => sum + row.quantity, 0);
    this.offeredPlaces = offeredPlaces;
    this.totals = Array.from(totals, ([currency, cents]) => ({ currency, amount: cents / 100 }));
    this.updatedAt = new Date();
  }
}
