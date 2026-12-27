import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Event } from '../../../models/event.model';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section>
      <a routerLink="/organizer/my-events">Mes événements</a>
      @if (loading) { <p>Chargement…</p> }
      @if (error) { <p role="alert">{{ error }}</p> }
      @if (event; as item) {
        <h1>{{ item.title }}</h1>
        <p>{{ item.description }}</p>
        <dl>
          <dt>Statut</dt><dd>{{ item.status }}</dd>
          <dt>Catégorie événementielle</dt><dd>{{ item.category.name }}</dd>
          <dt>Lieu</dt><dd>{{ item.venue.name }}, {{ item.venue.city }}</dd>
          <dt>Début</dt><dd>{{ item.startDateTime | date:'medium' }}</dd>
          <dt>Capacité</dt><dd>{{ item.capacity }}</dd>
        </dl>
        <h2>Types de billets</h2>
        <ul>
          @for (tier of item.ticketTiers; track tier.id) {
            <li>{{ tier.name }} · {{ tier.price }} MAD · {{ tier.quantity }} places</li>
          } @empty {
            <li>Aucun type de billet.</li>
          }
        </ul>
        @if (item.status === 'DRAFT') {
          <a [routerLink]="['/organizer/event-form', item.id]">Modifier le brouillon</a>
        }
      }
    </section>
  `
})
export class EventDetailComponent {
  event?: Event;
  loading = true;
  error = '';

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    const destroy = inject(DestroyRef);
    const service = inject(EventService);
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.error = 'Identifiant d’événement invalide.';
      this.loading = false;
      return;
    }
    service.getManagedEvent(id).pipe(takeUntilDestroyed(destroy)).subscribe({
      next: event => { this.event = event; this.loading = false; },
      error: () => { this.error = 'Événement indisponible pour ce compte.'; this.loading = false; }
    });
  }
}
