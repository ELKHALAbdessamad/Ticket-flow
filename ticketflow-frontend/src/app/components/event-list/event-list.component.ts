import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Event, PageResponse, EventSearchParams } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { FavoritesService } from '../../services/favorites.service';
import { CurrencyService } from '../../services/currency.service';
import { AuthService } from '../../auth/auth.service';
import { BookingService } from '../../services/booking.service';
import { TicketService } from '../../services/ticket.service';
import { catchError, forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-event-list',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './event-list.component.html',
  styleUrls: ['./event-list.component.scss']
})
export class EventListComponent implements OnChanges, OnDestroy {
  @Input() searchParams: EventSearchParams = {};
  @Output() pageChange = new EventEmitter<number>();

  readonly favorites = inject(FavoritesService);
  readonly currency = inject(CurrencyService);
  readonly auth = inject(AuthService);
  private readonly bookingService = inject(BookingService);
  private readonly ticketService = inject(TicketService);
  private search?: Subscription;

  events: Event[] = [];
  bookedEventIds = new Set<number>();
  stockLowIds = new Set<number>();
  soldOutIds = new Set<number>();
  availableMap = new Map<number, number>();
  quickFilter: 'ALL' | 'TODAY' | 'WEEKEND' | 'MONTH' | 'FAVORITES' | 'BOOKED' | 'LOW_STOCK' | 'AVAILABLE' = 'ALL';
  maxPrice: number | null = null;
  loading = false;
  error: string | null = null;
  pageResponse: PageResponse<Event> | null = null;

  get filteredEvents(): Event[] {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86_400_000;
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).getTime();

    return this.events.filter(ev => {
      if (this.maxPrice !== null && this.maxPrice >= 0 && ev.ticketTiers?.length) {
        if (this.getMinPrice(ev) > this.maxPrice) return false;
      }
      if (this.quickFilter === 'FAVORITES') return this.favorites.has(ev.id);
      if (this.quickFilter === 'BOOKED') return this.isBooked(ev.id);
      if (this.quickFilter === 'LOW_STOCK') return this.isLowStock(ev) || this.isSoldOut(ev);
      if (this.quickFilter === 'AVAILABLE') {
        return !this.isSoldOut(ev) && (ev.ticketTiers ?? []).some(t => t.quantity > 0);
      }
      const evTime = Date.parse(ev.startDateTime);
      if (Number.isNaN(evTime)) return this.quickFilter === 'ALL';
      if (this.quickFilter === 'TODAY') return evTime >= startOfToday && evTime < endOfToday;
      if (this.quickFilter === 'WEEKEND') {
        const day = new Date(evTime).getDay();
        const diffDays = (evTime - startOfToday) / 86_400_000;
        return diffDays >= 0 && diffDays <= 7 && (day === 0 || day === 6 || day === 5);
      }
      if (this.quickFilter === 'MONTH') return evTime >= startOfToday && evTime <= endOfMonth;
      return true;
    });
  }

  toggleFavorite(eventId: number, domEvent: MouseEvent): void {
    domEvent.preventDefault();
    domEvent.stopPropagation();
    if (!this.auth.isAuthenticated) {
      void this.auth.login(window.location.pathname);
      return;
    }
    this.favorites.toggle(eventId);
  }

  constructor(private eventService: EventService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['searchParams']) {
      this.loadEvents();
    }
  }

  loadEvents(): void {
    this.loading = true;
    this.error = null;

    this.search?.unsubscribe();
    this.search = this.eventService.searchEvents(this.searchParams).subscribe({
      next: (response) => {
        this.pageResponse = response;
        this.events = response.content;
        this.loading = false;
        if (this.auth.isAuthenticated) {
          this.loadPersonalBadges();
        }
      },
      error: (error) => {
        console.error('Erreur lors du chargement des événements:', error);
        this.error = 'Impossible de charger les événements. Veuillez réessayer.';
        this.loading = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.search?.unsubscribe();
  }

  private loadPersonalBadges(): void {
    if (this.auth.workspace === 'CUSTOMER') {
      forkJoin({
        bookings: this.bookingService.getMyBookings(0, 100).pipe(catchError(() => of([]))),
        tickets: this.ticketService.getMyTickets().pipe(catchError(() => of([])))
      }).subscribe(({ bookings, tickets }) => {
        const ids = new Set<number>();
        for (const b of bookings) {
          if (b.status === 'CONFIRMED') {
            for (const line of b.lines ?? []) ids.add(Number(line.eventId));
          }
        }
        for (const t of tickets) {
          if (t.status === 'ISSUED' || t.status === 'VALIDATED') ids.add(Number(t.eventId));
        }
        this.bookedEventIds = ids;
      });
    }
    const calls = this.events.slice(0, 20).map(ev =>
      this.bookingService.getEventInventory(ev.id).pipe(catchError(() => of([])))
    );
    if (calls.length) {
      forkJoin(calls).subscribe(results => {
        const low = new Set<number>();
        const sold = new Set<number>();
        const avail = new Map<number, number>();
        results.forEach((rows, idx) => {
          const ev = this.events[idx];
          if (!ev || !rows.length) return;
          const total = rows.reduce((s, r) => s + (r.totalQuantity ?? 0), 0);
          const available = rows.reduce((s, r) => s + Math.max(0, r.availableQuantity ?? 0), 0);
          avail.set(ev.id, available);
          if (total > 0 && available <= 0) sold.add(ev.id);
          else if (total > 0 && (available <= 15 || available / total <= 0.2)) low.add(ev.id);
        });
        this.stockLowIds = low;
        this.soldOutIds = sold;
        this.availableMap = avail;
      });
    }
  }

  isBooked(eventId: number): boolean {
    return this.auth.isAuthenticated && this.auth.workspace === 'CUSTOMER' && this.bookedEventIds.has(eventId);
  }

  isSoldOut(ev: Event): boolean {
    if (this.soldOutIds.has(ev.id)) return true;
    const total = (ev.ticketTiers ?? []).reduce((s, t) => s + (t.quantity ?? 0), 0);
    return (ev.ticketTiers ?? []).length > 0 && total <= 0;
  }

  isLowStock(ev: Event): boolean {
    if (this.isSoldOut(ev)) return false;
    if (this.stockLowIds.has(ev.id)) return true;
    const total = (ev.ticketTiers ?? []).reduce((s, t) => s + (t.quantity ?? 0), 0);
    return total > 0 && total <= 15;
  }

  stockBadgeText(ev: Event): string {
    if (this.isSoldOut(ev)) return 'Complet';
    const live = this.availableMap.get(ev.id);
    return live !== undefined ? `⚠ Plus que ${live} place(s)` : '⚠ Stock limité';
  }

  trackEvent(_: number, event: Event): number {
    return event.id;
  }

  onPageChange(page: number): void {
    if (page >= 0 && this.pageResponse && page < this.pageResponse.totalPages) {
      this.pageChange.emit(page);
    }
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  getMinPrice(event: Event): number {
    if (!event.ticketTiers || event.ticketTiers.length === 0) {
      return 0;
    }
    return Math.min(...event.ticketTiers.map(tier => tier.price));
  }
}
