import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EventService } from '../../services/event.service';
import { FavoritesService } from '../../services/favorites.service';
import { ProFeaturesService } from '../../services/pro-features.service';
import { Event } from '../../models/event.model';

@Component({
  selector: 'app-favorites-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="fav-page container" tabindex="-1">
      <header class="fav-head">
        <div>
          <p class="eyebrow">MA SÉLECTION</p>
          <h1>Favoris &amp; organisateurs suivis</h1>
          <p class="lead">Retrouvez vos événements enregistrés et les scènes que vous suivez pour ne rater aucune ouverture de billetterie.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
          <a routerLink="/agenda" class="btn-outline">Voir dans l’agenda →</a>
          <a routerLink="/evenements" class="btn-outline">Explorer le catalogue →</a>
        </div>
      </header>

      <section class="fav-section">
        <h2>Événements favoris ({{ favoriteEvents.length }})</h2>
        @if (favoriteEvents.length) {
          <div class="fav-grid">
            @for (ev of favoriteEvents; track ev.id) {
              <article class="fav-card surface">
                <div class="fav-meta">{{ ev.startDateTime | date:'dd/MM/yyyy · HH:mm' }} · {{ ev.venue.city }}</div>
                <h3>{{ ev.title }}</h3>
                <p class="fav-venue">{{ ev.venue.name }}</p>
                <div class="fav-actions">
                  <a [routerLink]="['/events', ev.id]" class="btn-primary-sm">Voir &amp; réserver →</a>
                  <button type="button" class="btn-text" (click)="removeFav(ev.id)">Retirer</button>
                </div>
              </article>
            }
          </div>
        } @else {
          <div class="empty-box surface">
            <p>Vous n’avez pas encore ajouté d’événement en favori. Cliquez sur le cœur d’une carte dans le catalogue.</p>
            <a routerLink="/evenements" class="btn-primary-sm">Parcourir les événements</a>
          </div>
        }
      </section>

      <section class="fav-section">
        <h2>Organisateurs suivis ({{ followedOrgs.length }})</h2>
        @if (followedOrgs.length) {
          <div class="org-list">
            @for (orgId of followedOrgs; track orgId) {
              <div class="org-chip surface">
                <a [routerLink]="['/organisateurs', orgId]">Organisateur #{{ orgId }} →</a>
                <button type="button" class="btn-text" (click)="unfollow(orgId)">Ne plus suivre</button>
              </div>
            }
          </div>
        } @else {
          <div class="empty-box surface">
            <p>Suivez un organisateur depuis sa page publique pour être alerté de ses prochaines dates.</p>
            <a routerLink="/organisateurs/ticketflow-live" class="btn-primary-sm">Découvrir TicketFlow Live</a>
          </div>
        }
      </section>
    </main>
  `,
  styles: [`
    .fav-page { padding-block: clamp(1.75rem, 4vw, 3rem); display: grid; gap: 2rem; }
    .fav-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .25rem 0 .4rem; font-size: clamp(1.8rem, 3.6vw, 2.5rem); color: var(--heading-color); letter-spacing: -.03em; }
    h2 { margin: 0 0 .9rem; font-size: 1.2rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); max-width: 60ch; }
    .btn-outline { display: inline-flex; align-items: center; min-height: 40px; padding: 0 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); text-decoration: none; color: var(--text-primary); font-weight: 620; }
    .fav-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: 1rem; }
    .surface { border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-primary); }
    .fav-card { padding: 1.15rem; display: grid; gap: .35rem; border-left: 4px solid #e11d48; }
    .fav-meta { font-size: .74rem; font-weight: 700; color: #e11d48; text-transform: uppercase; }
    .fav-card h3 { margin: 0; font-size: 1.05rem; color: var(--heading-color); }
    .fav-venue { margin: 0 0 .5rem; font-size: .85rem; color: var(--text-secondary); }
    .fav-actions { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .btn-primary-sm { display: inline-flex; align-items: center; min-height: 36px; padding: 0 .85rem; border-radius: var(--radius-sm); background: var(--primary-color); color: #fff; text-decoration: none; font-size: .84rem; font-weight: 650; }
    .btn-text { border: none; background: transparent; color: var(--text-secondary); font: inherit; font-size: .82rem; font-weight: 600; cursor: pointer; }
    .btn-text:hover { color: var(--danger-color); }
    .empty-box { padding: 1.5rem; display: grid; gap: .75rem; justify-items: start; color: var(--text-secondary); }
    .empty-box p { margin: 0; }
    .org-list { display: flex; flex-wrap: wrap; gap: .75rem; }
    .org-chip { padding: .65rem 1rem; display: inline-flex; align-items: center; gap: 1rem; }
    .org-chip a { color: var(--heading-color); text-decoration: none; font-weight: 650; }
  `]
})
export class FavoritesPageComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly favorites = inject(FavoritesService);
  private readonly pro = inject(ProFeaturesService);
  favoriteEvents: Event[] = [];
  followedOrgs: string[] = [];

  ngOnInit(): void {
    this.followedOrgs = this.pro.followedOrganizers();
    this.loadEvents();
  }

  private loadEvents(): void {
    const ids = new Set(this.favorites.getAll());
    this.eventService.searchEvents({ page: 0, size: 50 }).subscribe({
      next: res => {
        this.favoriteEvents = (res.content || []).filter(e => ids.has(e.id));
      }
    });
  }

  removeFav(id: number): void {
    this.favorites.toggle(id);
    this.favoriteEvents = this.favoriteEvents.filter(e => e.id !== id);
  }

  unfollow(orgId: string): void {
    this.pro.toggleFollowOrganizer(orgId);
    this.followedOrgs = this.pro.followedOrganizers();
  }
}
