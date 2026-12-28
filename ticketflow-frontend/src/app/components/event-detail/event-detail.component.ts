import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { Event, TicketTier } from '../../models/event.model';
import { AuthService } from '../../auth/auth.service';
import { EventService } from '../../services/event.service';
import { downloadCalendarIcs } from '../../services/calendar.util';
import { FavoritesService } from '../../services/favorites.service';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './event-detail.component.html',
  styleUrls: ['./event-detail.component.scss']
})
export class EventDetailComponent implements OnInit {
  readonly favorites = inject(FavoritesService);
  get canReserve(): boolean { return !this.auth.isAuthenticated || this.auth.workspace === 'CUSTOMER'; }
  event: Event | null = null;
  loading = false;
  selectedTier?: TicketTier;
  quantity = 1;
  shareCopied = false;

  addToCalendar(): void {
    if (!this.event) return;
    downloadCalendarIcs({
      uid: `event-${this.event.id}`,
      title: this.event.title,
      description: this.event.description,
      location: this.event.venue
        ? [this.event.venue.name, this.event.venue.address, this.event.venue.city].filter(Boolean).join(', ')
        : undefined,
      startDateTime: this.event.startDateTime,
      endDateTime: this.event.endDateTime
    });
  }

  async copyEventLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href);
      this.shareCopied = true;
      window.setTimeout(() => { this.shareCopied = false; }, 2200);
    } catch {
      this.shareCopied = false;
    }
  }

  isOnSale(tier: TicketTier): boolean {
    const now = Date.now();
    return this.event?.status === 'PUBLISHED' && now < Date.parse(this.event.startDateTime)
      && now >= Date.parse(tier.salesStartDate) && now < Date.parse(tier.salesEndDate)
      && tier.quantity > 0;
  }

  selectTier(tier: TicketTier): void {
    this.selectedTier = tier;
    this.quantity = 1;
  }

  changeQuantity(delta: number): void {
    if (this.selectedTier) {
      this.quantity = Math.max(1, Math.min(this.quantity + delta, this.selectedTier.quantity));
    }
  }
  error: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private eventService: EventService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      const id = +params['id'];
      if (id) {
        this.loadEvent(id);
      }
    });
  }

  loadEvent(id: number): void {
    this.selectedTier = undefined;
    this.loading = true;
    this.error = null;

    this.eventService.getEvent(id).subscribe({
      next: (event) => {
        this.event = event;
        this.loading = false;
      },
      error: (error) => {
        console.error('Erreur lors du chargement de l\'événement:', error);
        this.error = 'Impossible de charger cet événement. Il n\'existe peut-être pas ou n\'est pas publié.';
        this.loading = false;
      }
    });
  }

  formatDateTime(dateString: string): string {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(date);
  }
}
