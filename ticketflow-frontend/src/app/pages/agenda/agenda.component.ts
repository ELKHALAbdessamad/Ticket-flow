import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Event } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { downloadCalendarIcs } from '../../services/calendar.util';

interface CalendarDay {
  date: Date;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  events: Event[];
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
          <p class="lead">Parcourez les dates publiées mois par mois, repérez vos prochaines sorties et ajoutez-les à votre calendrier.</p>
        </div>
        <div class="month-nav" role="group" aria-label="Navigation par mois">
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftMonth(-1)" aria-label="Mois précédent">←</button>
          <span class="month-label">{{ monthTitle }}</span>
          <button type="button" class="btn btn-secondary btn-sm" (click)="shiftMonth(1)" aria-label="Mois suivant">→</button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="jumpToFirstEvent()">Prochaine date</button>
        </div>
      </header>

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
                  [class.outside]="!cell.inCurrentMonth"
                  [class.today]="cell.isToday"
                  [class.has-events]="cell.events.length > 0"
                  [class.selected]="selectedDayKey === dayKey(cell.date)"
                  (click)="selectDay(cell)"
                  [attr.aria-label]="cell.date.toLocaleDateString('fr-FR') + ' : ' + cell.events.length + ' événement(s)'">
                  <span class="day-num">{{ cell.dayNumber }}</span>
                  @if (cell.events.length > 0) {
                    <span class="day-events">
                      @for (ev of cell.events.slice(0, 2); track ev.id) {
                        <span class="ev-dot">{{ ev.title }}</span>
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
                <p class="muted">Aucun événement prévu à cette date.</p>
              } @else {
                <ul class="timeline">
                  @for (ev of selectedDay.events; track ev.id) {
                    <li>
                      <span class="t-time">{{ ev.startDateTime | date:'HH:mm' }}</span>
                      <div class="t-body">
                        <a [routerLink]="['/events', ev.id]" class="t-title">{{ ev.title }}</a>
                        <p class="t-meta">{{ ev.venue.name }} · {{ ev.venue.city }}</p>
                        <div class="t-actions">
                          <a [routerLink]="['/events', ev.id]" class="t-link">Voir & réserver →</a>
                          <button type="button" class="t-ics" (click)="exportIcs(ev)">.ics</button>
                        </div>
                      </div>
                    </li>
                  }
                </ul>
              }
            } @else {
              <div class="side-head">
                <h2>Prochaines dates ({{ upcomingEvents.length }})</h2>
              </div>
              @if (upcomingEvents.length === 0) {
                <p class="muted">Aucun événement publié à venir pour le moment.</p>
              } @else {
                <ul class="timeline">
                  @for (ev of upcomingEvents; track ev.id) {
                    <li>
                      <span class="t-time">{{ ev.startDateTime | date:'dd/MM' }}</span>
                      <div class="t-body">
                        <a [routerLink]="['/events', ev.id]" class="t-title">{{ ev.title }}</a>
                        <p class="t-meta">{{ ev.startDateTime | date:'HH:mm' }} · {{ ev.venue.city }}</p>
                        <div class="t-actions">
                          <a [routerLink]="['/events', ev.id]" class="t-link">Voir & réserver →</a>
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
    .agenda-page { padding-block: clamp(1.75rem, 4vw, 3rem) 4rem; }
    .agenda-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem 1.5rem; margin-bottom: 1.5rem; }
    .agenda-head h1 { margin-top: .35rem; font-size: clamp(1.85rem, 3.6vw, 2.75rem); color: var(--heading-color); }
    .lead { margin-top: .45rem; color: var(--text-secondary); font-size: .95rem; max-width: 52ch; }
    .month-nav { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .month-label { min-width: 9.5rem; text-align: center; font-weight: 700; color: var(--heading-color); text-transform: capitalize; font-size: .96rem; }
    .btn-sm { min-height: 36px; padding: .35rem .75rem; font-size: .84rem; }
    .agenda-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(17rem, .9fr); gap: 1.25rem; align-items: start; }
    .calendar-card { padding: 1rem; }
    .weekdays { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .3rem; margin-bottom: .45rem; text-align: center; font-size: .74rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--text-secondary); }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .3rem; }
    .day-cell { min-height: 82px; padding: .4rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); display: flex; flex-direction: column; align-items: stretch; gap: .25rem; text-align: left; cursor: pointer; font: inherit; transition: border-color 140ms, background-color 140ms; }
    .day-cell:hover { border-color: var(--primary-color); background: var(--bg-hover); }
    .day-cell.outside { opacity: .45; }
    .day-cell.today .day-num { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--primary-color); color: #fff; }
    .day-cell.has-events { border-color: var(--primary-color); background: var(--bg-tint); }
    .day-cell.selected { outline: 2px solid var(--primary-color); outline-offset: -1px; }
    .day-num { font-size: .8rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .day-events { display: grid; gap: .18rem; }
    .ev-dot { font-size: .68rem; font-weight: 600; line-height: 1.2; padding: .15rem .3rem; border-radius: 3px; background: var(--primary-color); color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ev-more { font-size: .68rem; font-weight: 700; color: var(--primary-color); }
    .agenda-side { padding: 1.15rem; position: sticky; top: 5rem; }
    .side-head { display: flex; justify-content: space-between; align-items: baseline; gap: .5rem; padding-bottom: .75rem; margin-bottom: .85rem; border-bottom: 1px solid var(--border-subtle); }
    .side-head h2 { font-size: 1rem; color: var(--heading-color); text-transform: capitalize; }
    .clear-btn { border: 0; background: transparent; color: var(--primary-color); font: inherit; font-size: .78rem; font-weight: 650; cursor: pointer; }
    .timeline { list-style: none; margin: 0; padding: 0; display: grid; gap: .8rem; }
    .timeline li { display: grid; grid-template-columns: 3.6rem minmax(0, 1fr); gap: .7rem; padding-bottom: .8rem; border-bottom: 1px solid var(--border-subtle); }
    .timeline li:last-child { border-bottom: 0; padding-bottom: 0; }
    .t-time { font-size: .8rem; font-weight: 750; color: var(--primary-color); font-variant-numeric: tabular-nums; padding-top: .1rem; }
    .t-body { display: grid; gap: .2rem; }
    .t-title { font-weight: 700; color: var(--heading-color); text-decoration: none; font-size: .92rem; }
    .t-title:hover { color: var(--primary-color); }
    .t-meta { font-size: .8rem; color: var(--text-secondary); }
    .t-actions { display: flex; gap: .6rem; align-items: center; margin-top: .25rem; }
    .t-link { font-size: .78rem; font-weight: 650; color: var(--primary-color); text-decoration: none; }
    .t-ics { padding: .12rem .45rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--bg-secondary); color: var(--text-primary); font: inherit; font-size: .72rem; font-weight: 650; cursor: pointer; }
    .t-ics:hover { border-color: var(--primary-color); color: var(--primary-color); }
    .muted { color: var(--text-secondary); font-size: .88rem; }
    @media (max-width: 900px) {
      .agenda-layout { grid-template-columns: 1fr; }
      .agenda-side { position: static; }
      .day-cell { min-height: 60px; padding: .28rem; }
      .ev-dot { font-size: .62rem; }
    }
  `]
})
export class AgendaComponent implements OnInit {
  private readonly eventService = inject(EventService);

  readonly weekdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  events: Event[] = [];
  loading = true;
  error = '';

  currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  selectedDay: CalendarDay | null = null;
  selectedDayKey = '';

  get monthTitle(): string {
    return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(this.currentMonth);
  }

  get upcomingEvents(): Event[] {
    return [...this.events].sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
  }

  get calendarDays(): CalendarDay[] {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(year, month, 1 - startOffset);
    const todayKey = this.dayKey(new Date());

    const byDay = new Map<string, Event[]>();
    for (const ev of this.events) {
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
      },
      error: () => {
        this.error = 'Impossible de charger l’agenda des événements.';
        this.loading = false;
      }
    });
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
      location: ev.venue ? [ev.venue.name, ev.venue.address, ev.venue.city].filter(Boolean).join(', ') : undefined,
      startDateTime: ev.startDateTime,
      endDateTime: ev.endDateTime
    });
  }

  dayKey(d: Date): string {
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
