import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Event } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { BookingService } from '../../services/booking.service';
import { TicketService } from '../../services/ticket.service';
import { FavoritesService } from '../../services/favorites.service';
import { AuthService } from '../../auth/auth.service';
import { downloadCalendarIcs } from '../../services/calendar.util';

type AgendaKind = 'BOOKED' | 'PENDING' | 'SOLDOUT' | 'LOW_STOCK' | 'FAVORITE' | 'PUBLISHED';
type LegendFilter = 'ALL' | 'PUBLISHED' | 'FAVORITE' | 'BOOKED' | 'PENDING' | 'LOW_STOCK';

interface CalendarDay {
  date: Date;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  events: Event[];
}

interface StockInfo {
  available: number;
  total: number;
  low: boolean;
  soldOut: boolean;
  fromLiveInventory: boolean;
}

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="container agenda-page" tabindex="-1">
      <header class="agenda-head">
        <div>
          <p class="eyebrow">Planification culturelle</p>
          <h1>Agenda des événements</h1>
          <p class="lead">
            @if (auth.isAuthenticated) {
              Visualisez d’un coup d’œil vos événements réservés, vos favoris, les alertes de stock limité et toute la programmation publiée.
            } @else {
              Parcourez les dates publiées mois par mois, repérez les événements proches de la rupture de stock et connectez-vous pour suivre vos favoris et réservations.
            }
          </p>
        </div>
        <div class="month-nav" role="group" aria-label="Navigation par mois">
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftMonth(-1)" aria-label="Mois précédent">←</button>
          <span class="month-label">{{ monthTitle }}</span>
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftMonth(1)" aria-label="Mois suivant">→</button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="jumpToFirstEvent()">Prochaine date</button>
        </div>
      </header>

      <section class="legend-bar surface" aria-label="Légende et filtres de statut">
        <button type="button" class="legend-chip" [class.active]="activeFilter === 'ALL'" (click)="setFilter('ALL')">
          <span>Tous ({{ events.length }})</span>
        </button>
        <button type="button" class="legend-chip is-published" [class.active]="activeFilter === 'PUBLISHED'" (click)="setFilter('PUBLISHED')">
          <span class="swatch sw-published" aria-hidden="true"></span>
          <span>Publié ({{ countPublished }})</span>
        </button>
        @if (auth.isAuthenticated) {
          <button type="button" class="legend-chip is-favorite" [class.active]="activeFilter === 'FAVORITE'" (click)="setFilter('FAVORITE')">
            <span class="swatch sw-favorite" aria-hidden="true"></span>
            <span>♥ Favori ({{ countFavorite }})</span>
          </button>
        }
        @if (isCustomer) {
          <button type="button" class="legend-chip is-booked" [class.active]="activeFilter === 'BOOKED'" (click)="setFilter('BOOKED')">
            <span class="swatch sw-booked" aria-hidden="true"></span>
            <span>✓ Réservé / Payé ({{ countBooked }})</span>
          </button>
        }
        @if (isCustomer && countPending > 0) {
          <button type="button" class="legend-chip is-pending" [class.active]="activeFilter === 'PENDING'" (click)="setFilter('PENDING')">
            <span class="swatch sw-pending" aria-hidden="true"></span>
            <span>En attente ({{ countPending }})</span>
          </button>
        }
        <button type="button" class="legend-chip is-low" [class.active]="activeFilter === 'LOW_STOCK'" (click)="setFilter('LOW_STOCK')">
          <span class="swatch sw-low" aria-hidden="true"></span>
          <span>Stock limité ({{ countLowStock }})</span>
        </button>
        @if (countSoldOut > 0) {
          <span class="legend-static">
            <span class="swatch sw-soldout" aria-hidden="true"></span>
            <span>Complet ({{ countSoldOut }})</span>
          </span>
        }
      </section>

      @if (loading) {
        <div class="loading" role="status"><div class="spinner" aria-hidden="true"></div><p>Chargement de l’agenda…</p></div>
      } @else if (error) {
        <div class="error" role="alert"><p>{{ error }}</p><button type="button" class="btn btn-primary" (click)="load()">Réessayer</button></div>
      } @else {
        <section class="agenda-layout">
          <div class="calendar-card surface">
            <div class="weekdays" aria-hidden="true">
              @for (d of weekdays; track d) { <span>{{ d }}</span> }
            </div>
            <div class="calendar-grid">
              @for (cell of calendarDays; track cell.date.getTime()) {
                <button
                  type="button"
                  class="day-cell"
                  [ngClass]="dayCellClasses(cell)"
                  (click)="selectDay(cell)"
                  [attr.aria-label]="cell.date.toLocaleDateString('fr-FR') + ' : ' + cell.events.length + ' événement(s)'">
                  <span class="day-top">
                    <span class="day-num">{{ cell.dayNumber }}</span>
                    @if (cell.events.length > 0 && hasCellBooked(cell)) {
                      <span class="cell-mini mini-booked" title="Événement réservé / payé" aria-hidden="true">✓</span>
                    } @else if (cell.events.length > 0 && hasCellFavorite(cell)) {
                      <span class="cell-mini mini-favorite" title="Dans vos favoris" aria-hidden="true">♥</span>
                    } @else if (cell.events.length > 0 && hasCellLowStock(cell)) {
                      <span class="cell-mini mini-low" title="Stock limité" aria-hidden="true">!</span>
                    }
                  </span>
                  @if (cell.events.length > 0) {
                    <span class="day-events">
                      @for (ev of cell.events.slice(0, 2); track ev.id) {
                        <span class="ev-dot" [ngClass]="'kind-' + eventKind(ev)" [attr.title]="ev.title + ' — ' + kindLabel(ev)">
                          @if (isBooked(ev.id)) { ✓ }
                          @if (isFavorite(ev.id)) { ♥ }
                          @if (!isBooked(ev.id) && isLowStock(ev)) { ⚠ }
                          {{ ev.title }}
                        </span>
                      }
                      @if (cell.events.length > 2) {
                        <span class="ev-more">+{{ cell.events.length - 2 }}</span>
                      }
                    </span>
                  }
                </button>
              }
            </div>
          </div>

          <aside class="agenda-side surface" aria-live="polite">
            @if (selectedDay) {
              <div class="side-head">
                <h2>{{ selectedDay.date | date:'EEEE d MMMM':'':'fr' }}</h2>
                <button type="button" class="clear-btn" (click)="selectedDay = null; selectedDayKey = ''">Tout afficher</button>
              </div>
              @if (selectedDay.events.length === 0) {
                <p class="muted">Aucun événement prévu à cette date pour ce filtre.</p>
              } @else {
                <ul class="timeline">
                  @for (ev of selectedDay.events; track ev.id) {
                    <li [ngClass]="'tl-' + eventKind(ev)">
                      <span class="t-time">{{ ev.startDateTime | date:'HH:mm' }}</span>
                      <div class="t-body">
                        <div class="t-badges">
                          <span class="status-pill" [ngClass]="'pill-' + eventKind(ev)">{{ kindLabel(ev) }}</span>
                          @if (isBooked(ev.id) && isFavorite(ev.id)) {
                            <span class="status-pill pill-FAVORITE">♥ Favori</span>
                          }
                          @if (stockOf(ev).low && !stockOf(ev).soldOut && (isBooked(ev.id) || isPending(ev.id))) {
                            <span class="status-pill pill-LOW_STOCK">⚠ Stock limité</span>
                          }
                        </div>
                        <a [routerLink]="['/events', ev.id]" class="t-title">{{ ev.title }}</a>
                        <p class="t-meta">{{ ev.venue.name }} · {{ ev.venue.city }}</p>
                        @if (stockLabel(ev); as sl) {
                          <p class="t-stock" [class.sold]="stockOf(ev).soldOut">{{ sl }}</p>
                        }
                        <div class="t-actions">
                          @if (isBooked(ev.id)) {
                            <a routerLink="/billets" class="t-link t-link-booked">Voir mon billet →</a>
                          } @else {
                            <a [routerLink]="['/events', ev.id]" class="t-link">Voir &amp; réserver →</a>
                          }
                          <button
                            type="button"
                            class="t-fav"
                            [class.active]="isFavorite(ev.id)"
                            (click)="toggleFavorite(ev.id)"
                            [attr.aria-label]="!auth.isAuthenticated ? 'Connectez-vous pour ajouter aux favoris' : (isFavorite(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris')">
                            {{ isFavorite(ev.id) ? '♥' : '♡' }}
                          </button>
                          <button type="button" class="t-ics" (click)="exportIcs(ev)">.ics</button>
                        </div>
                      </div>
                    </li>
                  }
                </ul>
              }
            } @else {
              <div class="side-head">
                <h2>Prochaines dates ({{ filteredEvents.length }})</h2>
              </div>
              @if (filteredEvents.length === 0) {
                <p class="muted">Aucun événement ne correspond au filtre sélectionné.</p>
              } @else {
                <ul class="timeline">
                  @for (ev of filteredEvents; track ev.id) {
                    <li [ngClass]="'tl-' + eventKind(ev)">
                      <span class="t-time">{{ ev.startDateTime | date:'dd/MM' }}</span>
                      <div class="t-body">
                        <div class="t-badges">
                          <span class="status-pill" [ngClass]="'pill-' + eventKind(ev)">{{ kindLabel(ev) }}</span>
                          @if (isBooked(ev.id) && isFavorite(ev.id)) {
                            <span class="status-pill pill-FAVORITE">♥ Favori</span>
                          }
                          @if (stockOf(ev).low && !stockOf(ev).soldOut && (isBooked(ev.id) || isPending(ev.id))) {
                            <span class="status-pill pill-LOW_STOCK">⚠ Stock limité</span>
                          }
                        </div>
                        <a [routerLink]="['/events', ev.id]" class="t-title">{{ ev.title }}</a>
                        <p class="t-meta">{{ ev.startDateTime | date:'HH:mm' }} · {{ ev.venue.city }}</p>
                        @if (stockLabel(ev); as sl) {
                          <p class="t-stock" [class.sold]="stockOf(ev).soldOut">{{ sl }}</p>
                        }
                        <div class="t-actions">
                          @if (isBooked(ev.id)) {
                            <a routerLink="/billets" class="t-link t-link-booked">Voir mon billet →</a>
                          } @else {
                            <a [routerLink]="['/events', ev.id]" class="t-link">Voir &amp; réserver →</a>
                          }
                          <button
                            type="button"
                            class="t-fav"
                            [class.active]="isFavorite(ev.id)"
                            (click)="toggleFavorite(ev.id)"
                            [attr.aria-label]="!auth.isAuthenticated ? 'Connectez-vous pour ajouter aux favoris' : (isFavorite(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris')">
                            {{ isFavorite(ev.id) ? '♥' : '♡' }}
                          </button>
                          <button type="button" class="t-ics" (click)="exportIcs(ev)">.ics</button>
                        </div>
                      </div>
                    </li>
                  }
                </ul>
              }
            }
          </aside>
        </section>
      }
    </main>
  `,
  styles: [`
    .agenda-page { padding-block: clamp(1.75rem, 4vw, 3rem) 4rem; display: grid; gap: 1.15rem; }
    .agenda-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem 1.5rem; }
    .agenda-head h1 { margin-top: .35rem; font-size: clamp(1.85rem, 3.6vw, 2.75rem); color: var(--heading-color); }
    .lead { margin-top: .45rem; color: var(--text-secondary); font-size: .95rem; max-width: 56ch; }
    .month-nav { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .month-label { min-width: 9.5rem; text-align: center; font-weight: 700; color: var(--heading-color); text-transform: capitalize; font-size: .96rem; }
    .btn-sm { min-height: 36px; padding: .35rem .75rem; font-size: .84rem; }

    /* Legend & interactive status filter bar */
    .legend-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .7rem .9rem; }
    .legend-chip, .legend-static {
      display: inline-flex; align-items: center; gap: .42rem;
      padding: .34rem .72rem; border-radius: 999px;
      border: 1px solid var(--border-color); background: var(--bg-primary);
      color: var(--text-primary); font: inherit; font-size: .8rem; font-weight: 640;
      cursor: pointer; transition: border-color 140ms, background-color 140ms, color 140ms;
    }
    .legend-static { cursor: default; }
    .legend-chip:hover { border-color: var(--primary-color); }
    .legend-chip.active { background: var(--plum); border-color: var(--plum); color: #fff; }
    .legend-chip.is-published.active { background: #861b5a; border-color: #861b5a; color: #fff; }
    .legend-chip.is-favorite.active { background: #e11d48; border-color: #e11d48; color: #fff; }
    .legend-chip.is-booked.active { background: #047857; border-color: #047857; color: #fff; }
    .legend-chip.is-pending.active { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
    .legend-chip.is-low.active { background: #b45309; border-color: #b45309; color: #fff; }
    .swatch { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .sw-published { background: #861b5a; }
    .sw-favorite { background: #e11d48; }
    .sw-booked { background: #047857; }
    .sw-pending { background: #1d4ed8; }
    .sw-low { background: #d97706; }
    .sw-soldout { background: #991b1b; }
    .legend-chip.active .swatch { background: #fff; }

    .agenda-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(18rem, .95fr); gap: 1.25rem; align-items: start; }
    .calendar-card { padding: 1rem; }
    .weekdays { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .3rem; margin-bottom: .45rem; text-align: center; font-size: .74rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--text-secondary); }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .3rem; }
    .day-cell { min-height: 86px; padding: .4rem; border: 1.5px solid var(--border-subtle); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); display: flex; flex-direction: column; align-items: stretch; gap: .25rem; text-align: left; cursor: pointer; font: inherit; transition: border-color 140ms, background-color 140ms; }
    .day-cell:hover { border-color: var(--primary-color); background: var(--bg-hover); }
    .day-cell.outside { opacity: .45; }
    .day-top { display: flex; justify-content: space-between; align-items: center; }
    .day-cell.today .day-num { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--primary-color); color: #fff; }
    .day-cell.has-events { border-color: #861b5a; background: rgba(134, 27, 90, 0.06); }
    .day-cell.cell-FAVORITE { border-color: #e11d48; background: rgba(225, 29, 72, 0.08); }
    .day-cell.cell-BOOKED { border-color: #047857; background: rgba(4, 120, 87, 0.09); }
    .day-cell.cell-PENDING { border-color: #1d4ed8; background: rgba(29, 78, 216, 0.08); }
    .day-cell.cell-LOW_STOCK { border-color: #d97706; background: rgba(217, 119, 6, 0.09); }
    .day-cell.cell-SOLDOUT { border-color: #991b1b; background: rgba(153, 27, 27, 0.08); }
    .day-cell.selected { outline: 2.5px solid var(--plum); outline-offset: -1px; }
    .day-num { font-size: .8rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .cell-mini { display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; color: #fff; font-size: .62rem; font-weight: 800; line-height: 1; }
    .mini-booked { background: #047857; }
    .mini-favorite { background: #e11d48; }
    .mini-low { background: #d97706; }

    .day-events { display: grid; gap: .18rem; }
    .ev-dot { font-size: .67rem; font-weight: 660; line-height: 1.25; padding: .15rem .32rem; border-radius: 4px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ev-dot.kind-PUBLISHED { background: #861b5a; }
    .ev-dot.kind-FAVORITE { background: #e11d48; }
    .ev-dot.kind-BOOKED { background: #047857; }
    .ev-dot.kind-PENDING { background: #1d4ed8; }
    .ev-dot.kind-LOW_STOCK { background: #b45309; }
    .ev-dot.kind-SOLDOUT { background: #991b1b; }
    .ev-more { font-size: .68rem; font-weight: 700; color: var(--primary-color); }

    .agenda-side { padding: 1.15rem; position: sticky; top: 5rem; max-height: 78vh; overflow-y: auto; }
    .side-head { display: flex; justify-content: space-between; align-items: baseline; gap: .5rem; padding-bottom: .75rem; margin-bottom: .85rem; border-bottom: 1px solid var(--border-subtle); }
    .side-head h2 { font-size: 1rem; color: var(--heading-color); text-transform: capitalize; }
    .clear-btn { border: 0; background: transparent; color: var(--primary-color); font: inherit; font-size: .78rem; font-weight: 650; cursor: pointer; }
    .timeline { list-style: none; margin: 0; padding: 0; display: grid; gap: .8rem; }
    .timeline li { display: grid; grid-template-columns: 3.4rem minmax(0, 1fr); gap: .65rem; padding: .65rem .7rem; border-radius: var(--radius-sm); border-left: 4px solid #861b5a; background: var(--bg-secondary); }
    .timeline li.tl-FAVORITE { border-left-color: #e11d48; background: rgba(225, 29, 72, 0.06); }
    .timeline li.tl-BOOKED { border-left-color: #047857; background: rgba(4, 120, 87, 0.07); }
    .timeline li.tl-PENDING { border-left-color: #1d4ed8; background: rgba(29, 78, 216, 0.06); }
    .timeline li.tl-LOW_STOCK { border-left-color: #d97706; background: rgba(217, 119, 6, 0.08); }
    .timeline li.tl-SOLDOUT { border-left-color: #991b1b; background: rgba(153, 27, 27, 0.07); }
    .t-time { font-size: .8rem; font-weight: 760; color: var(--heading-color); font-variant-numeric: tabular-nums; padding-top: .15rem; }
    .t-body { display: grid; gap: .25rem; }
    .t-badges { display: flex; flex-wrap: wrap; gap: .3rem; }
    .status-pill { display: inline-flex; align-items: center; gap: .25rem; padding: .12rem .48rem; border-radius: 999px; font-size: .68rem; font-weight: 740; color: #fff; }
    .pill-PUBLISHED { background: #861b5a; }
    .pill-FAVORITE { background: #e11d48; }
    .pill-BOOKED { background: #047857; }
    .pill-PENDING { background: #1d4ed8; }
    .pill-LOW_STOCK { background: #b45309; }
    .pill-SOLDOUT { background: #991b1b; }
    .t-title { font-weight: 700; color: var(--heading-color); text-decoration: none; font-size: .92rem; line-height: 1.25; }
    .t-title:hover { color: var(--primary-color); }
    .t-meta { font-size: .8rem; color: var(--text-secondary); margin: 0; }
    .t-stock { font-size: .76rem; font-weight: 700; color: #b45309; margin: 0; }
    .t-stock.sold { color: #991b1b; }
    .t-actions { display: flex; gap: .55rem; align-items: center; margin-top: .25rem; flex-wrap: wrap; }
    .t-link { font-size: .78rem; font-weight: 680; color: var(--primary-color); text-decoration: none; }
    .t-link-booked { color: #047857; }
    .t-fav { padding: .1rem .48rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-primary); color: var(--text-secondary); font: inherit; font-size: .85rem; line-height: 1.3; cursor: pointer; }
    .t-fav.active { border-color: #e11d48; background: #e11d48; color: #fff; }
    .t-ics { padding: .12rem .45rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--bg-primary); color: var(--text-primary); font: inherit; font-size: .72rem; font-weight: 650; cursor: pointer; }
    .t-ics:hover { border-color: var(--primary-color); color: var(--primary-color); }
    .muted { color: var(--text-secondary); font-size: .88rem; }
    @media (max-width: 900px) {
      .agenda-layout { grid-template-columns: 1fr; }
      .agenda-side { position: static; max-height: none; }
      .day-cell { min-height: 62px; padding: .28rem; }
      .ev-dot { font-size: .61rem; }
    }
  `]
})
export class AgendaComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly bookingService = inject(BookingService);
  private readonly ticketService = inject(TicketService);
  readonly favorites = inject(FavoritesService);
  readonly auth = inject(AuthService);

  readonly weekdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  events: Event[] = [];
  bookedEventIds = new Set<number>();
  pendingEventIds = new Set<number>();
  stockMap = new Map<number, StockInfo>();
  loading = true;
  error = '';
  activeFilter: LegendFilter = 'ALL';

  currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  selectedDay: CalendarDay | null = null;
  selectedDayKey = '';

  get isCustomer(): boolean {
    return this.auth.isAuthenticated && this.auth.workspace === 'CUSTOMER';
  }

  get monthTitle(): string {
    return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(this.currentMonth);
  }

  get upcomingEvents(): Event[] {
    return [...this.events].sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
  }

  get filteredEvents(): Event[] {
    const list = this.upcomingEvents;
    if (this.activeFilter === 'ALL') return list;
    if (this.activeFilter === 'FAVORITE') return list.filter(e => this.isFavorite(e.id));
    if (this.activeFilter === 'BOOKED') return list.filter(e => this.isBooked(e.id));
    if (this.activeFilter === 'PENDING') return list.filter(e => this.isPending(e.id));
    if (this.activeFilter === 'LOW_STOCK') return list.filter(e => this.isLowStock(e) || this.stockOf(e).soldOut);
    return list.filter(e => this.eventKind(e) === 'PUBLISHED');
  }

  get countPublished(): number { return this.events.filter(e => this.eventKind(e) === 'PUBLISHED').length; }
  get countFavorite(): number { return this.events.filter(e => this.isFavorite(e.id)).length; }
  get countBooked(): number { return this.events.filter(e => this.isBooked(e.id)).length; }
  get countPending(): number { return this.events.filter(e => this.isPending(e.id)).length; }
  get countLowStock(): number { return this.events.filter(e => this.stockOf(e).low && !this.stockOf(e).soldOut).length; }
  get countSoldOut(): number { return this.events.filter(e => this.stockOf(e).soldOut).length; }

  get calendarDays(): CalendarDay[] {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    const todayKey = this.dayKey(new Date());

    const byDay = new Map<string, Event[]>();
    for (const ev of this.filteredEvents) {
      const k = this.dayKey(new Date(ev.startDateTime));
      const list = byDay.get(k) ?? [];
      list.push(ev);
      byDay.set(k, list);
    }

    const cells: CalendarDay[] = [];
    for (let i = 0; i < 42; i++) {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const key = this.dayKey(date);
      cells.push({
        date,
        dayNumber: date.getDate(),
        inCurrentMonth: date.getMonth() === month,
        isToday: key === todayKey,
        events: byDay.get(key) ?? []
      });
    }
    return cells;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.eventService.searchEvents({ page: 0, size: 100 }).subscribe({
      next: page => {
        this.events = page.content ?? [];
        this.loading = false;
        this.jumpToFirstEvent();
        if (this.auth.isAuthenticated) {
          this.loadPersonalAndStock();
        }
      },
      error: () => {
        this.error = 'Impossible de charger l’agenda des événements.';
        this.loading = false;
      }
    });
  }

  private loadPersonalAndStock(): void {
    if (this.isCustomer) {
      forkJoin({
        bookings: this.bookingService.getMyBookings(0, 100).pipe(catchError(() => of([]))),
        tickets: this.ticketService.getMyTickets().pipe(catchError(() => of([])))
      }).subscribe(({ bookings, tickets }) => {
        const booked = new Set<number>();
        const pending = new Set<number>();
        for (const b of bookings) {
          for (const line of b.lines ?? []) {
            if (b.status === 'CONFIRMED') booked.add(Number(line.eventId));
            else if (b.status === 'PENDING_PAYMENT') pending.add(Number(line.eventId));
          }
        }
        for (const t of tickets) {
          if (t.status === 'ISSUED' || t.status === 'VALIDATED') booked.add(Number(t.eventId));
        }
        this.bookedEventIds = booked;
        this.pendingEventIds = pending;
      });
    }

    const invCalls = this.events.slice(0, 25).map(ev =>
      this.bookingService.getEventInventory(ev.id).pipe(catchError(() => of([])))
    );
    if (invCalls.length) {
      forkJoin(invCalls).subscribe(results => {
        results.forEach((rows, idx) => {
          const ev = this.events[idx];
          if (!ev || !rows.length) return;
          const total = rows.reduce((s, r) => s + (r.totalQuantity ?? 0), 0);
          const available = rows.reduce((s, r) => s + Math.max(0, r.availableQuantity ?? 0), 0);
          this.stockMap.set(ev.id, {
            available,
            total,
            soldOut: total > 0 && available <= 0,
            low: total > 0 && available > 0 && (available <= 15 || available / total <= 0.2),
            fromLiveInventory: true
          });
        });
      });
    }
  }

  setFilter(f: LegendFilter): void {
    this.activeFilter = f;
    this.selectedDay = null;
    this.selectedDayKey = '';
  }

  isFavorite(eventId: number): boolean {
    return this.auth.isAuthenticated && this.favorites.has(eventId);
  }

  isBooked(eventId: number): boolean {
    return this.isCustomer && this.bookedEventIds.has(eventId);
  }

  isPending(eventId: number): boolean {
    return this.isCustomer && !this.bookedEventIds.has(eventId) && this.pendingEventIds.has(eventId);
  }

  stockOf(ev: Event): StockInfo {
    const live = this.stockMap.get(ev.id);
    if (live) return live;
    const total = (ev.ticketTiers ?? []).reduce((s, t) => s + (t.quantity ?? 0), 0);
    return {
      available: total,
      total,
      soldOut: (ev.ticketTiers ?? []).length > 0 && total <= 0,
      low: total > 0 && total <= 15,
      fromLiveInventory: false
    };
  }

  isLowStock(ev: Event): boolean {
    return this.stockOf(ev).low;
  }

  stockLabel(ev: Event): string {
    const st = this.stockOf(ev);
    if (st.soldOut) return 'Complet — toutes les places sont vendues';
    if (st.low) {
      return st.fromLiveInventory
        ? `⚠ Stock limité : plus que ${st.available} place(s) disponible(s)`
        : `⚠ Stock limité (${st.total} places configurées)`;
    }
    return '';
  }

  eventKind(ev: Event): AgendaKind {
    if (this.isBooked(ev.id)) return 'BOOKED';
    if (this.isPending(ev.id)) return 'PENDING';
    const st = this.stockOf(ev);
    if (st.soldOut) return 'SOLDOUT';
    if (st.low) return 'LOW_STOCK';
    if (this.isFavorite(ev.id)) return 'FAVORITE';
    return 'PUBLISHED';
  }

  kindLabel(ev: Event): string {
    const k = this.eventKind(ev);
    return ({
      BOOKED: '✓ Réservé / Payé',
      PENDING: 'En attente de paiement',
      SOLDOUT: 'Complet',
      LOW_STOCK: '⚠ Stock limité',
      FAVORITE: '♥ Favori',
      PUBLISHED: 'Publié'
    } as Record<AgendaKind, string>)[k];
  }

  dayCellClasses(cell: CalendarDay): Record<string, boolean> {
    const kinds = cell.events.map(e => this.eventKind(e));
    const priority: AgendaKind[] = ['BOOKED', 'PENDING', 'SOLDOUT', 'LOW_STOCK', 'FAVORITE', 'PUBLISHED'];
    const top = priority.find(p => kinds.includes(p));
    return {
      outside: !cell.inCurrentMonth,
      today: cell.isToday,
      'has-events': cell.events.length > 0,
      selected: this.selectedDayKey === this.dayKey(cell.date),
      [`cell-${top}`]: !!top && top !== 'PUBLISHED'
    };
  }

  hasCellBooked(cell: CalendarDay): boolean { return cell.events.some(e => this.isBooked(e.id)); }
  hasCellFavorite(cell: CalendarDay): boolean { return cell.events.some(e => this.isFavorite(e.id)); }
  hasCellLowStock(cell: CalendarDay): boolean { return cell.events.some(e => this.isLowStock(e) || this.stockOf(e).soldOut); }

  toggleFavorite(eventId: number): void {
    if (!this.auth.isAuthenticated) {
      void this.auth.login(window.location.pathname);
      return;
    }
    this.favorites.toggle(eventId);
  }

  shiftMonth(delta: number): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + delta, 1);
    this.selectedDay = null;
    this.selectedDayKey = '';
  }

  jumpToFirstEvent(): void {
    const first = this.upcomingEvents[0];
    if (!first) return;
    const d = new Date(first.startDateTime);
    if (!Number.isNaN(d.getTime())) {
      this.currentMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    }
  }

  selectDay(cell: CalendarDay): void {
    this.selectedDay = cell;
    this.selectedDayKey = this.dayKey(cell.date);
  }

  exportIcs(ev: Event): void {
    downloadCalendarIcs({
      uid: `event-${ev.id}`,
      title: ev.title,
      description: ev.description,
      location: `${ev.venue.name}, ${ev.venue.city}`,
      startDateTime: ev.startDateTime,
      endDateTime: ev.endDateTime
    });
  }

  dayKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
