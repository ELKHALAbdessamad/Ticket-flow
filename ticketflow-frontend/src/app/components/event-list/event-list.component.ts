import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Event, PageResponse, EventSearchParams } from '../../models/event.model';
import { EventService } from '../../services/event.service';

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

  private search?: Subscription;

  events: Event[] = [];
  loading = false;
  error: string | null = null;
  pageResponse: PageResponse<Event> | null = null;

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
