import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventService } from '../../services/event.service';
import { ProFeaturesService } from '../../services/pro-features.service';
import { Event } from '../../models/event.model';

@Component({
  selector: 'app-organizer-public',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="org-pub container" tabindex="-1">
      <header class="org-banner">
        <div class="org-avatar">{{ displayName.slice(0, 1).toUpperCase() }}</div>
        <div class="org-info">
          <p class="eyebrow">ORGANISATEUR VÉRIFIÉ</p>
          <h1>{{ displayName }}</h1>
          <p class="org-bio">Programmation culturelle, concerts live et spectacles à Rabat, Casablanca et Marrakech. Réservez vos billets officiels TicketFlow avec contrôle QR unique.</p>
        </div>
        <button type="button" class="follow-btn" [class.following]="following" (click)="toggleFollow()">
          {{ following ? '✓ Abonné' : '+ Suivre' }}
        </button>
      </header>

      <section>
        <h2>Prochaines dates ({{ events.length }})</h2>
        <div class="ev-grid">
          @for (ev of events; track ev.id) {
            <article class="ev-card surface">
              <div class="ev-meta">{{ ev.startDateTime | date:'dd/MM/yyyy · HH:mm' }} · {{ ev.venue.city }}</div>
              <h3>{{ ev.title }}</h3>
              <p class="ev-venue">{{ ev.venue.name }}</p>
              <a [routerLink]="['/events', ev.id]" class="ev-link">Voir &amp; réserver →</a>
            </article>
          } @empty {
            <p class="muted">Aucun événement publié actuellement.</p>
          }
        </div>
      </section>
    </main>
  `,
  styles: [`
    .org-pub { padding-block: clamp(1.75rem, 4vw, 3rem); display: grid; gap: 2rem; }
    .org-banner { background: var(--plum); color: #fbf9fa; border-radius: 16px; padding: clamp(1.5rem, 4vw, 2.5rem); display: flex; flex-wrap: wrap; align-items: center; gap: 1.25rem; }
    .org-avatar { width: 64px; height: 64px; border-radius: 14px; background: var(--primary-color); display: grid; place-items: center; font-size: 1.8rem; font-weight: 800; color: #fff; flex-shrink: 0; }
    .org-info { flex: 1; min-width: 220px; display: grid; gap: .3rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--pink); }
    h1 { margin: 0; font-size: clamp(1.5rem, 3.2vw, 2.2rem); color: #fff; }
    .org-bio { margin: 0; color: rgba(251, 249, 250, .82); font-size: .92rem; max-width: 60ch; line-height: 1.5; }
    .follow-btn { min-height: 42px; padding: 0 1.25rem; border-radius: var(--radius-sm); border: 1px solid rgba(255, 255, 255, .3); background: var(--primary-color); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .follow-btn.following { background: rgba(255, 255, 255, .14); }
    h2 { margin: 0 0 1rem; font-size: 1.25rem; color: var(--heading-color); }
    .ev-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: 1rem; }
    .surface { border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-primary); }
    .ev-card { padding: 1.15rem; display: grid; gap: .3rem; }
    .ev-meta { font-size: .74rem; font-weight: 700; color: var(--primary-color); text-transform: uppercase; }
    .ev-card h3 { margin: 0; font-size: 1.05rem; color: var(--heading-color); }
    .ev-venue { margin: 0 0 .45rem; font-size: .84rem; color: var(--text-secondary); }
    .ev-link { color: var(--primary-color); font-weight: 650; text-decoration: none; font-size: .86rem; }
    .muted { color: var(--text-secondary); }
  `]
})
export class OrganizerPublicComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly eventService = inject(EventService);
  private readonly pro = inject(ProFeaturesService);
  orgId = 'ticketflow-live';
  displayName = 'TicketFlow Live';
  following = false;
  events: Event[] = [];

  ngOnInit(): void {
    this.orgId = this.route.snapshot.paramMap.get('id') || 'ticketflow-live';
    this.displayName = this.orgId.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    this.following = this.pro.followedOrganizers().includes(this.orgId);
    this.eventService.searchEvents({ page: 0, size: 30 }).subscribe({
      next: res => { this.events = res.content || []; }
    });
  }

  toggleFollow(): void {
    this.following = this.pro.toggleFollowOrganizer(this.orgId);
  }
}
