import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { Event, EventStatus } from '../../../models/event.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './event-list.component.html',
  styleUrl: './event-list.component.scss'
})
export class EventListComponent implements OnInit {
  private eventService = inject(EventService);
  
  events: Event[] = [];
  searchKeyword = '';
  statusFilter = '';
  loading = true;
  error = '';

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.loading = true;
    this.eventService.searchEvents({
      keyword: this.searchKeyword || undefined,
      page: 0,
      size: 100
    }).subscribe({
      next: (response) => {
        this.events = response.content;
        if (this.statusFilter) {
          this.events = this.events.filter(e => e.status === this.statusFilter);
        }
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger les événements.';
        this.loading = false;
      }
    });
  }

  onSearch(): void {
    this.loadEvents();
  }

  onFilterChange(): void {
    this.loadEvents();
  }

  getStatusLabel(status: EventStatus): string {
    const labels: Record<EventStatus, string> = {
      'DRAFT': 'Brouillon',
      'PUBLISHED': 'Publié',
      'CLOSED': 'Fermé',
      'CANCELLED': 'Annulé'
    };
    return labels[status] || status;
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  publishEvent(event: Event): void {
    if (!confirm(`Publier l'événement "${event.title}" ?`)) return;
    this.eventService.publishEvent(event.id).subscribe({
      next: () => {
        this.loadEvents();
      },
      error: () => {
        this.error = 'Erreur lors de la publication de l\'événement.';
      }
    });
  }

  closeEvent(event: Event): void {
    if (!confirm(`Clôturer l'événement "${event.title}" ?`)) return;
    this.eventService.closeEvent(event.id).subscribe({
      next: () => {
        this.loadEvents();
      },
      error: () => {
        this.error = 'Erreur lors de la clôture de l\'événement.';
      }
    });
  }

  cancelEvent(event: Event): void {
    if (!confirm(`Annuler l'événement "${event.title}" ? Cette action est irréversible.`)) return;
    this.eventService.cancelEvent(event.id).subscribe({
      next: () => {
        this.loadEvents();
      },
      error: () => {
        this.error = 'Erreur lors de l\'annulation de l\'événement.';
      }
    });
  }

  canPublish(event: Event): boolean {
    return event.status === 'DRAFT';
  }

  canClose(event: Event): boolean {
    return event.status === 'PUBLISHED';
  }

  canCancel(event: Event): boolean {
    return event.status !== 'CANCELLED';
  }
}
