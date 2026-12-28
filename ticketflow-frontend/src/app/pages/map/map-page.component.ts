import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { EventService } from '../../services/event.service';
import { Event } from '../../models/event.model';
import { CurrencyService } from '../../services/currency.service';

interface CityCluster {
  city: string;
  lat: number;
  lng: number;
  events: Event[];
}

const MOROCCO_BOUNDS = L.latLngBounds(
  L.latLng(20.2, -18.0), // Southwest (Lagouira / Atlantic)
  L.latLng(36.3, -0.5)   // Northeast (Mediterranean / Oujda)
);

const LABEL_OFFSETS: Record<string, { dir: 'left' | 'right' | 'bottom' | 'top'; dx: number; dy: number }> = {
  rabat: { dir: 'right', dx: 12, dy: -4 },
  casablanca: { dir: 'left', dx: -12, dy: 2 },
  marrakech: { dir: 'left', dx: -12, dy: 4 },
  tanger: { dir: 'right', dx: 12, dy: 0 },
  fes: { dir: 'right', dx: 12, dy: 0 },
  agadir: { dir: 'left', dx: -12, dy: 0 },
  oujda: { dir: 'left', dx: -12, dy: 0 }
};

const MOROCCO_COORDS: Record<string, { lat: number; lng: number }> = {
  rabat: { lat: 34.0209, lng: -6.8416 },
  casablanca: { lat: 33.5731, lng: -7.5898 },
  marrakech: { lat: 31.6295, lng: -7.9811 },
  tanger: { lat: 35.7595, lng: -5.834 },
  fes: { lat: 34.0181, lng: -5.0078 },
  agadir: { lat: 30.4278, lng: -9.5981 },
  meknes: { lat: 33.8935, lng: -5.5473 },
  oujda: { lat: 34.6814, lng: -1.9086 },
  tetouan: { lat: 35.5889, lng: -5.3626 },
  essaouira: { lat: 31.5085, lng: -9.7595 },
  dakhla: { lat: 23.6848, lng: -15.957 },
  laayoune: { lat: 27.1253, lng: -13.1625 }
};

@Component({
  selector: 'app-map-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="map-page container" tabindex="-1">
      <header class="map-head">
        <div>
          <p class="eyebrow">CARTOGRAPHIE OFFICIELLE · MAROC</p>
          <h1>Carte des événements au Maroc</h1>
          <p class="lead">Naviguez uniquement à l’intérieur des frontières du Maroc (Leaflet + Esri/OSM + contour GeoJSON unifié).</p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn-outline" (click)="resetView()">Recentrer le Maroc</button>
          <a routerLink="/evenements" class="btn-outline">Vue catalogue →</a>
        </div>
      </header>

      <div class="map-grid">
        <section class="map-canvas surface" aria-label="Carte interactive du Maroc">
          <div #mapEl class="leaflet-box"></div>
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
            <button type="button" class="clear-btn" (click)="resetView()">Afficher toutes les villes</button>
          }
          <ul class="ev-list">
            @for (ev of visibleEvents; track ev.id) {
              <li>
                <div class="ev-meta">{{ ev.startDateTime | date:'dd/MM/yyyy · HH:mm' }} · {{ ev.venue.city }}</div>
                <div class="ev-title">{{ ev.title }}</div>
                <div class="ev-venue">{{ ev.venue.name }}</div>
                <div class="ev-price" *ngIf="ev.ticketTiers.length">{{ currency.format(minPrice(ev)) }}</div>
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
    .head-actions { display: flex; flex-wrap: wrap; gap: .55rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); text-transform: uppercase; }
    h1 { margin: .25rem 0 .4rem; font-size: clamp(1.8rem, 3.6vw, 2.5rem); line-height: 1.1; color: var(--heading-color); letter-spacing: -.03em; }
    .lead { margin: 0; color: var(--text-secondary); max-width: 62ch; font-size: .95rem; }
    .btn-outline { display: inline-flex; align-items: center; min-height: 40px; padding: 0 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); text-decoration: none; color: var(--text-primary); font: inherit; font-weight: 620; font-size: .86rem; cursor: pointer; }
    .btn-outline:hover { background: var(--bg-hover); }
    .map-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.25rem; align-items: start; }
    .surface { border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-primary); }
    .map-canvas { overflow: hidden; }
    .leaflet-box { width: 100%; height: 470px; background: #dce8ef; z-index: 1; }
    ::ng-deep .tf-map-marker { background: transparent !important; border: none !important; }
    ::ng-deep .tf-pin { position: relative; width: 28px; height: 28px; border-radius: 50%; background: #1b1120; color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 12px; border: 2.5px solid #fff; box-shadow: 0 3px 10px rgba(27,17,32,.38); transition: transform 140ms, background 140ms; cursor: pointer; }
    ::ng-deep .tf-pin.is-active { background: #861b5a; transform: scale(1.16); }
    ::ng-deep .tf-pin-label { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(255,255,255,0.95); color: #1b1120; border: 1px solid rgba(27,17,32,0.16); border-radius: 999px; padding: 2px 8px; font-size: 11px; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 8px rgba(27,17,32,0.16); pointer-events: none; }
    ::ng-deep .tf-pin.is-active .tf-pin-label { background: #861b5a; color: #fff; border-color: #861b5a; }
    .city-pins { padding: .9rem; display: flex; flex-wrap: wrap; gap: .55rem; border-top: 1px solid var(--border-color); }
    .city-pill { display: inline-flex; align-items: center; gap: .45rem; padding: .45rem .8rem; border: 1px solid var(--border-color); border-radius: 999px; background: var(--bg-primary); color: var(--text-primary); font: inherit; font-size: .84rem; font-weight: 620; cursor: pointer; }
    .city-pill .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--primary-color); }
    .city-pill strong { font-variant-numeric: tabular-nums; color: var(--primary-color); }
    .city-pill.active { background: var(--primary-color); color: #fff; border-color: var(--primary-color); }
    .city-pill.active .dot { background: #fff; }
    .city-pill.active strong { color: #fff; }
    .map-sidebar { padding: 1.15rem; display: grid; gap: .85rem; max-height: 550px; overflow-y: auto; }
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
    .ev-price { font-size: .85rem; font-weight: 700; color: var(--text-primary); font-variant-numeric: tabular-nums; }
    .ev-actions { display: flex; flex-wrap: wrap; gap: .85rem; margin-top: .25rem; }
    .ev-link, .ext-link { font-size: .82rem; font-weight: 650; text-decoration: none; color: var(--primary-color); }
    .ext-link { color: var(--text-secondary); }
    .empty { color: var(--text-secondary); font-size: .9rem; }
    @media (max-width: 900px) { .map-grid { grid-template-columns: 1fr; } .leaflet-box { height: 340px; } }
  `]
})
export class MapPageComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapEl', { static: true }) mapEl!: ElementRef<HTMLDivElement>;
  private readonly eventService = inject(EventService);
  readonly currency = inject(CurrencyService);

  private map?: L.Map;
  private markerLayer = L.layerGroup();

  events: Event[] = [];
  clusters: CityCluster[] = [];
  selectedCity = '';

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 50 }).subscribe({
      next: res => {
        this.events = res.content || [];
        const byCity = new Map<string, Event[]>();
        for (const ev of this.events) {
          const city = (ev.venue?.city || 'Rabat').trim();
          const list = byCity.get(city) ?? [];
          list.push(ev);
          byCity.set(city, list);
        }
        this.clusters = Array.from(byCity.entries()).map(([city, list]) => {
          const c = MOROCCO_COORDS[this.normalize(city)] ?? { lat: 33.97, lng: -6.85 };
          return { city, ...c, events: list };
        });
        this.renderMarkers();
      }
    });
  }

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl.nativeElement, {
      center: [28.7, -9.2],
      zoom: 5,
      minZoom: 5,
      maxZoom: 13,
      maxBounds: MOROCCO_BOUNDS,
      maxBoundsViscosity: 1.0,
      worldCopyJump: false
    });

    // Real Esri World Topo Map tiles (free, no API key required), bounded strictly to Morocco
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, OpenStreetMap contributors',
      minZoom: 5,
      maxZoom: 13,
      noWrap: true
    }).addTo(this.map);

    // Unified real GeoJSON boundary of Morocco (zero internal partition line, works offline too)
    fetch('assets/morocco.geojson')
      .then(r => (r.ok ? r.json() : null))
      .then(geo => {
        if (!geo || !this.map) return;
        const layer = L.geoJSON(geo, {
          style: {
            color: '#861b5a',
            weight: 2.6,
            fillColor: '#861b5a',
            fillOpacity: 0.06
          }
        }).addTo(this.map);
        this.map.fitBounds(layer.getBounds(), { padding: [18, 18], animate: false });
        this.map.setMaxBounds(MOROCCO_BOUNDS);
      })
      .catch(() => { /* tiles alone still bounded */ });

    this.markerLayer.addTo(this.map);
    this.renderMarkers();
    setTimeout(() => this.map?.invalidateSize(), 200);
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private renderMarkers(): void {
    this.markerLayer.clearLayers();
    if (!this.map) return;
    for (const c of this.clusters) {
      const isActive = this.selectedCity === c.city;
      const offset = LABEL_OFFSETS[this.normalize(c.city)] ?? { dir: 'right', dx: 12, dy: 0 };
      const labelPos = offset.dir === 'left'
        ? `right: 34px; top: calc(50% + ${offset.dy}px);`
        : `left: 34px; top: calc(50% + ${offset.dy}px);`;
      const icon = L.divIcon({
        className: 'tf-map-marker',
        html: `<div class="tf-pin${isActive ? ' is-active' : ''}" title="${c.city} (${c.events.length})">
                 <span>${c.events.length}</span>
                 <span class="tf-pin-label" style="${labelPos}">${c.city}</span>
               </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      const marker = L.marker([c.lat, c.lng], { icon })
        .on('click', () => this.selectCity(c))
        .bindPopup(`<strong>${c.city}</strong><br/>${c.events.length} événement(s) publié(s)`);
      marker.addTo(this.markerLayer);
    }
  }

  get visibleEvents(): Event[] {
    if (!this.selectedCity) return this.events;
    return this.events.filter(e => (e.venue?.city || '').trim() === this.selectedCity);
  }

  selectCity(cluster: CityCluster): void {
    this.selectedCity = cluster.city;
    this.renderMarkers();
    this.map?.flyTo([cluster.lat, cluster.lng], 9, { duration: 0.6 });
  }

  resetView(): void {
    this.selectedCity = '';
    this.renderMarkers();
    this.map?.fitBounds(MOROCCO_BOUNDS, { padding: [12, 12] });
  }

  minPrice(ev: Event): number {
    return ev.ticketTiers?.length ? Math.min(...ev.ticketTiers.map(t => t.price)) : 0;
  }

  osmLink(city: string): string {
    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(city + ', Maroc')}`;
  }

  private normalize(s: string): string {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
}
