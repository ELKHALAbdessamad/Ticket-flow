import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Event, PageResponse, EventSearchParams } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { FavoritesService } from '../../services/favorites.service';
import { CurrencyService } from '../../services/currency.service';
import { AuthService } from '../../auth/auth.service';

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
  private search?: Subscription;

  events: Event[] = [];
  quickFilter: 'ALL' | 'TODAY' | 'WEEKEND' | 'MONTH' | 'FAVORITES' | 'AVAILABLE' = 'ALL';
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
      if (this.quickFilter === 'AVAILABLE') {
        return (ev.ticketTiers ?? []).some(t => t.quantity > 0);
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
