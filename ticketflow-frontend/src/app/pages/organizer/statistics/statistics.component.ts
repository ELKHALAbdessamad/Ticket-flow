import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EMPTY, catchError, expand, forkJoin, map, of, reduce } from 'rxjs';
import { Event } from '../../../models/event.model';
import { BookingService, OrganizerBookingRow } from '../../../services/booking.service';
import { EventService } from '../../../services/event.service';

interface EventStatSummary {
  event: Event;
  confirmedBookings: number;
  pendingBookings: number;
  cancelledBookings: number;
  confirmedPlaces: number;
  pendingPlaces: number;
  offeredPlaces: number;
  fillRate: number;
  revenueByCurrency: { currency: string; amount: number }[];
}

@Component({
  selector: 'app-organizer-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './statistics.component.html',
  styleUrls: ['./statistics.component.scss']
})
export class StatisticsComponent implements OnInit {
  private readonly eventsApi = inject(EventService);
  private readonly bookings = inject(BookingService);
  private readonly destroyRef = inject(DestroyRef);

  events: Event[] = [];
  summaries: EventStatSummary[] = [];
  selectedEventId: number | null = null;
  loading = true;
  error: string | null = null;
  updatedAt: Date | null = null;

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.error = null;
    this.eventsApi.getMyEvents(0, 100).pipe(
      expand((response, page) => page + 1 < response.totalPages
        ? this.eventsApi.getMyEvents(page + 1, 100) : EMPTY),
      reduce((events, response) => events.concat(response.content), [] as Event[]),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: events => {
        this.events = events;
        if (events.length === 0) {
          this.summaries = [];
          this.updatedAt = new Date();
          this.loading = false;
          return;
        }
        const requests = events.map(ev =>
          this.bookings.getOrganizerBookings(ev.id, null, 0, 100).pipe(
            expand((response, page) => page + 1 < response.totalPages
              ? this.bookings.getOrganizerBookings(ev.id, null, page + 1, 100) : EMPTY),
            reduce((rows, response) => rows.concat(response.content), [] as OrganizerBookingRow[]),
            catchError(() => of([] as OrganizerBookingRow[])),
            map(rows => this.buildSummary(ev, rows))
          )
        );
        forkJoin(requests).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: summaries => {
            this.summaries = summaries.sort((a, b) => b.confirmedPlaces - a.confirmedPlaces || b.offeredPlaces - a.offeredPlaces);
            this.updatedAt = new Date();
            this.loading = false;
          },
          error: () => {
            this.error = 'Impossible d’agréger les réservations de vos événements.';
            this.loading = false;
          }
        });
      },
      error: () => {
        this.error = 'Impossible de charger vos événements.';
        this.loading = false;
      }
    });
  }

  selectEvent(eventId: number | null): void {
    this.selectedEventId = eventId;
  }

  get activeSummary(): EventStatSummary | null {
    if (this.selectedEventId === null) return null;
    return this.summaries.find(s => s.event.id === this.selectedEventId) ?? null;
  }

  // Global counts across ALL organizer events
  get totalEventsCount(): number { return this.events.length; }
  get publishedCount(): number { return this.events.filter(e => e.status === 'PUBLISHED').length; }
  get draftCount(): number { return this.events.filter(e => e.status === 'DRAFT').length; }
  get closedOrCancelledCount(): number { return this.events.filter(e => e.status === 'CLOSED' || e.status === 'CANCELLED').length; }

  get displayStats() {
    const scope = this.activeSummary ? [this.activeSummary] : this.summaries;
    const confirmedBookings = scope.reduce((s, r) => s + r.confirmedBookings, 0);
    const pendingBookings = scope.reduce((s, r) => s + r.pendingBookings, 0);
    const cancelledBookings = scope.reduce((s, r) => s + r.cancelledBookings, 0);
    const confirmedPlaces = scope.reduce((s, r) => s + r.confirmedPlaces, 0);
    const pendingPlaces = scope.reduce((s, r) => s + r.pendingPlaces, 0);
    const offeredPlaces = scope.reduce((s, r) => s + r.offeredPlaces, 0);
    const remainingPlaces = Math.max(0, offeredPlaces - confirmedPlaces - pendingPlaces);
    const fillRate = offeredPlaces > 0 ? Math.round((confirmedPlaces * 1000) / offeredPlaces) / 10 : 0;

    const revMap = new Map<string, number>();
    for (const item of scope) {
      for (const r of item.revenueByCurrency) {
        revMap.set(r.currency, (revMap.get(r.currency) ?? 0) + Math.round(r.amount * 100));
      }
    }
    const revenues = Array.from(revMap, ([currency, cents]) => ({ currency, amount: cents / 100 }));
    return { confirmedBookings, pendingBookings, cancelledBookings, confirmedPlaces, pendingPlaces, offeredPlaces, remainingPlaces, fillRate, revenues };
  }

  get insights(): { tone: 'ok' | 'warn' | 'info'; title: string; text: string }[] {
    const st = this.displayStats;
    const out: { tone: 'ok' | 'warn' | 'info'; title: string; text: string }[] = [];
    if (this.activeSummary) {
      if (st.fillRate >= 80) {
        out.push({ tone: 'ok', title: 'Forte demande détectée', text: 'Plus de 80 % de la capacité est confirmée. Pensez à vérifier vos agents d’entrée.' });
      } else if (this.activeSummary.event.status === 'DRAFT') {
        out.push({ tone: 'warn', title: 'Événement encore en brouillon', text: 'Aucune vente ne peut démarrer tant que l’événement n’est pas publié.' });
      } else if (st.fillRate < 25) {
        out.push({ tone: 'info', title: 'Remplissage à dynamiser', text: 'Partagez le lien de l’événement et vérifiez l’attractivité des tarifs et périodes de vente.' });
      }
      if (st.pendingBookings > 0) {
        out.push({ tone: 'warn', title: `${st.pendingBookings} paiement(s) en attente`, text: 'Ces places sont temporairement retenues et seront libérées automatiquement si non payées.' });
      }
      return out;
    }

    if (this.draftCount > 0) {
      out.push({ tone: 'warn', title: `${this.draftCount} événement(s) non publié(s)`, text: 'Publiez vos brouillons prêts pour augmenter votre capacité commercialisée.' });
    }
    if (st.confirmedPlaces > 0) {
      out.push({ tone: 'ok', title: `${st.confirmedPlaces} place(s) confirmée(s) et payée(s)`, text: `Taux de remplissage global de ${st.fillRate} % sur ${st.offeredPlaces} places proposées.` });
    } else if (this.publishedCount > 0) {
      out.push({ tone: 'info', title: 'Aucune vente confirmée pour le moment', text: 'Utilisez le lien de partage et l’agenda (/agenda) pour promouvoir vos événements publiés.' });
    }
    return out;
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = { PUBLISHED: 'Publié', DRAFT: 'Brouillon', CLOSED: 'Clôturé', CANCELLED: 'Annulé' };
    return map[status] ?? status;
  }

  private buildSummary(event: Event, rows: OrganizerBookingRow[]): EventStatSummary {
    const confirmed = rows.filter(r => r.status === 'CONFIRMED');
    const pending = rows.filter(r => r.status === 'PENDING_PAYMENT');
    const cancelled = rows.filter(r => r.status === 'CANCELLED' || r.status === 'EXPIRED' || r.status === 'PAYMENT_FAILED');
    const confirmedPlaces = confirmed.reduce((s, r) => s + (r.quantity || 0), 0);
    const pendingPlaces = pending.reduce((s, r) => s + (r.quantity || 0), 0);
    const offeredPlaces = (event.ticketTiers ?? []).reduce((s, t) => s + (t.quantity || 0), 0);
    const fillRate = offeredPlaces > 0 ? Math.round((confirmedPlaces * 1000) / offeredPlaces) / 10 : 0;

    const totals = new Map<string, number>();
    for (const row of confirmed) {
      totals.set(row.currency, (totals.get(row.currency) ?? 0) + Math.round(row.totalAmount * 100));
    }
    return {
      event,
      confirmedBookings: confirmed.length,
      pendingBookings: pending.length,
      cancelledBookings: cancelled.length,
      confirmedPlaces,
      pendingPlaces,
      offeredPlaces,
      fillRate,
      revenueByCurrency: Array.from(totals, ([currency, cents]) => ({ currency, amount: cents / 100 }))
    };
  }
}
