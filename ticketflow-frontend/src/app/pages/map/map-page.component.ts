import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { EventService } from '../../services/event.service';
import { Event } from '../../models/event.model';

interface CityCluster {
  city: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  events: Event[];
}

const MOROCCO_COORDS: Record<string, { x: number; y: number; lat: number; lng: number }> = {
  rabat: { x: 295, y: 125, lat: 34.0209, lng: -6.8416 },
  casablanca: { x: 215, y: 195, lat: 33.5731, lng: -7.5898 },
  marrakech: { x: 235, y: 280, lat: 31.6295, lng: -7.9811 },
  tanger: { x: 285, y: 65, lat: 35.7595, lng: -5.834 },
  fes: { x: 365, y: 135, lat: 34.0181, lng: -5.0078 },
  agadir: { x: 155, y: 325, lat: 30.4278, lng: -9.5981 },
  meknes: { x: 335, y: 165, lat: 33.8935, lng: -5.5473 }
};

@Component({
  selector: 'app-map-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="map-page container" tabindex="-1">
      <header class="map-head">
        <div>
          <p class="eyebrow">GÉOLOCALISATION</p>
          <h1>Carte des événements</h1>
          <p class="lead">Explorez les concerts, festivals et spectacles publiés par ville et ouvrez directement chaque lieu sur OpenStreetMap.</p>
        </div>
        <a routerLink="/evenements" class="btn-outline">Vue catalogue →</a>
      </header>

      <div class="map-grid">
        <section class="map-canvas surface" aria-label="Carte interactive des villes">
          <div class="map-frame-wrap">
            <svg viewBox="0 0 560 410" class="morocco-svg" role="img" aria-label="Carte interactive des événements au Maroc">
              <defs>
                <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#f3edf1"/>
                  <stop offset="100%" stop-color="#e8dde4"/>
                </linearGradient>
                <pattern id="gridPat" width="36" height="36" patternUnits="userSpaceOnUse">
                  <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(134,27,90,.06)" stroke-width="1"/>
                </pattern>
              </defs>
              <rect width="560" height="410" fill="transparent"/>
              <rect width="560" height="410" fill="url(#gridPat)"/>
              <!-- Stylized Morocco silhouette -->
              <path
                d="M 275 45 L 335 55 L 395 75 L 430 120 L 425 180 L 385 230 L 330 275 L 270 315 L 210 345 L 130 375 L 95 360 L 125 305 L 160 250 L 195 190 L 225 130 L 250 85 Z"
                fill="#ffffff"
                stroke="#d6c3cf"
                stroke-width="2.5"
                stroke-linejoin="round"/>
              <!-- Subtle region links -->
              @if (clusters.length > 1) {
                <path
                  [attr.d]="routePath"
                  fill="none"
                  stroke="#861b5a"
                  stroke-width="1.5"
                  stroke-dasharray="5 5"
                  opacity="0.38"/>
              }
              <!-- Compass / legend -->
              <text x="24" y="34" fill="#861b5a" font-size="11" font-weight="700" letter-spacing="1.8">MAROC · SCÈNES LIVE</text>
              <text x="24" y="52" fill="#5d4f58" font-size="11">Cliquez sur une ville pour filtrer</text>

              <!-- Interactive City Pins -->
              @for (cluster of clusters; track cluster.city) {
                <g
                  class="svg-pin"
                  [class.is-active]="selectedCity === cluster.city"
                  (click)="selectCity(cluster)"
                  [attr.transform]="'translate(' + cluster.x + ',' + cluster.y + ')'"
                  style="cursor:pointer;">
                  <circle r="22" fill="#861b5a" [attr.opacity]="selectedCity === cluster.city ? 0.28 : 0.14"/>
                  <circle r="13" [attr.fill]="selectedCity === cluster.city ? '#1b1120' : '#861b5a'" stroke="#ffffff" stroke-width="2.5"/>
                  <text y="4" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800">{{ cluster.events.length }}</text>
                  <g transform="translate(0, -24)">
                    <rect x="-46" y="-14" width="92" height="20" rx="10" [attr.fill]="selectedCity === cluster.city ? '#861b5a' : '#1b1120'"/>
                    <text y="0" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">{{ cluster.city }}</text>
                  </g>
                </g>
              }
            </svg>
          </div>
          <div class="city-pins">
            @for (cluster of clusters; track cluster.city) {
              <button
                type="button"
                class="city-pill"
                [class.active]="selectedCity === cluster.city"
                (click)="selectCity(cluster)">
                <span class="dot"></span>
                <span>{{ cluster.city }}</span>
                <strong>{{ cluster.events.length }}</strong>
              </button>
            }
          </div>
        </section>

        <aside class="map-sidebar surface">
          <div class="side-head">
            <h2>{{ selectedCity || 'Toutes les villes' }}</h2>
            <span class="count-badge">{{ visibleEvents.length }} date(s)</span>
          </div>
          @if (selectedCity) {
            <button type="button" class="clear-btn" (click)="selectedCity = ''">Afficher toutes les villes</button>
          }
          <ul class="ev-list">
            @for (ev of visibleEvents; track ev.id) {
              <li>
                <div class="ev-meta">{{ ev.startDateTime | date:'dd/MM/yyyy · HH:mm' }} · {{ ev.venue.city }}</div>
                <div class="ev-title">{{ ev.title }}</div>
                <div class="ev-venue">{{ ev.venue.name }}</div>
                <div class="ev-actions">
                  <a [routerLink]="['/events', ev.id]" class="ev-link">Voir &amp; réserver →</a>
                  <a [href]="osmLink(ev.venue.city)" target="_blank" rel="noopener noreferrer" class="ext-link">OpenStreetMap ↗</a>
                </div>
              </li>
            } @empty {
              <li class="empty">Aucun événement publié trouvé.</li>
            }
          </ul>
        </aside>
      </div>
    </main>
  `,
  styles: [`
    .map-page { padding-block: clamp(1.75rem, 4vw, 3rem); display: grid; gap: 1.5rem; }
    .map-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); text-transform: uppercase; }
    h1 { margin: .25rem 0 .4rem; font-size: clamp(1.8rem, 3.6vw, 2.5rem); line-height: 1.1; color: var(--heading-color); letter-spacing: -.03em; }
    .lead { margin: 0; color: var(--text-secondary); max-width: 60ch; font-size: .96rem; }
    .btn-outline { display: inline-flex; align-items: center; min-height: 40px; padding: 0 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); text-decoration: none; color: var(--text-primary); font-weight: 620; font-size: .88rem; }
    .map-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 1.25rem; align-items: start; }
    .surface { border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-primary); }
    .map-canvas { overflow: hidden; }
    .map-frame-wrap { width: 100%; height: 410px; background: #ede4ea; display: grid; place-items: center; overflow: hidden; }
    .morocco-svg { width: 100%; height: 100%; display: block; }
    .svg-pin circle { transition: fill 160ms, opacity 160ms; }
    .city-pins { padding: .95rem; display: flex; flex-wrap: wrap; gap: .55rem; border-top: 1px solid var(--border-color); }
    .city-pill { display: inline-flex; align-items: center; gap: .45rem; padding: .45rem .8rem; border: 1px solid var(--border-color); border-radius: 999px; background: var(--bg-primary); color: var(--text-primary); font: inherit; font-size: .84rem; font-weight: 620; cursor: pointer; }
    .city-pill .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--primary-color); }
    .city-pill strong { font-variant-numeric: tabular-nums; color: var(--primary-color); }
    .city-pill.active { background: var(--primary-color); color: #fff; border-color: var(--primary-color); }
    .city-pill.active .dot { background: #fff; }
    .city-pill.active strong { color: #fff; }
    .map-sidebar { padding: 1.15rem; display: grid; gap: .85rem; max-height: 520px; overflow-y: auto; }
    .side-head { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .side-head h2 { margin: 0; font-size: 1.15rem; color: var(--heading-color); }
    .count-badge { font-size: .78rem; font-weight: 700; color: var(--primary-color); background: var(--bg-secondary); padding: .2rem .55rem; border-radius: 999px; }
    .clear-btn { justify-self: start; border: none; background: transparent; color: var(--primary-color); font: inherit; font-size: .82rem; font-weight: 650; cursor: pointer; padding: 0; }
    .ev-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .8rem; }
    .ev-list li { padding-bottom: .8rem; border-bottom: 1px solid var(--border-subtle); display: grid; gap: .2rem; }
    .ev-list li:last-child { border-bottom: 0; padding-bottom: 0; }
    .ev-meta { font-size: .75rem; font-weight: 700; color: var(--primary-color); text-transform: uppercase; letter-spacing: .04em; }
    .ev-title { font-weight: 720; color: var(--heading-color); font-size: .95rem; }
    .ev-venue { font-size: .82rem; color: var(--text-secondary); }
    .ev-actions { display: flex; flex-wrap: wrap; gap: .85rem; margin-top: .25rem; }
    .ev-link, .ext-link { font-size: .82rem; font-weight: 650; text-decoration: none; color: var(--primary-color); }
    .ext-link { color: var(--text-secondary); }
    .empty { color: var(--text-secondary); font-size: .9rem; }
    @media (max-width: 900px) { .map-grid { grid-template-columns: 1fr; } .map-frame-wrap { height: 320px; } }
  `]
})
export class MapPageComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly sanitizer = inject(DomSanitizer);
  events: Event[] = [];
  clusters: CityCluster[] = [];
  selectedCity = '';
  osmEmbedUrl: SafeResourceUrl = this.buildEmbed(-9.8, 29.8, -4.5, 35.9);

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 50 }).subscribe({
      next: res => {
        this.events = res.content || [];
        const byCity = new Map<string, Event[]>();
        for (const ev of this.events) {
          const city = (ev.venue?.city || 'Maroc').trim();
          const list = byCity.get(city) ?? [];
          list.push(ev);
          byCity.set(city, list);
        }
        this.clusters = Array.from(byCity.entries()).map(([city, list]) => {
          const c = MOROCCO_COORDS[city.toLowerCase()] ?? { x: 240, y: 180, lat: 33.97, lng: -6.85 };
          return { city, ...c, events: list };
        });
      }
    });
  }

  get routePath(): string {
    if (this.clusters.length < 2) return '';
    return this.clusters.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  }

  get visibleEvents(): Event[] {
    if (!this.selectedCity) return this.events;
    return this.events.filter(e => (e.venue?.city || '').trim() === this.selectedCity);
  }

  selectCity(cluster: CityCluster): void {
    this.selectedCity = cluster.city;
    this.osmEmbedUrl = this.buildEmbed(cluster.lng - 0.14, cluster.lat - 0.09, cluster.lng + 0.14, cluster.lat + 0.09, cluster.lat, cluster.lng);
  }

  osmLink(city: string): string {
    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(city + ', Maroc')}`;
  }

  private buildEmbed(minLng: number, minLat: number, maxLng: number, maxLat: number, mLat?: number, mLng?: number): SafeResourceUrl {
    const marker = mLat && mLng ? `&marker=${mLat}%2C${mLng}` : '';
    const raw = `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik${marker}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(raw);
  }
}
