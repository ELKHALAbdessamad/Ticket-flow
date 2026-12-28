import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { LiveStatsDto, ProFeaturesService } from '../../../services/pro-features.service';
import { Event } from '../../../models/event.model';

@Component({
  selector: 'app-live-war-room',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="war-room">
      <header class="wr-head">
        <div>
          <p class="eyebrow"><span class="live-dot"></span> MODE JOUR J EN DIRECT</p>
          <h1>Live Check-in War Room</h1>
          <p class="lead">Suivi temps réel des entrées validées, taux de remplissage et affluence horaire (rafraîchissement auto toutes les 10 s).</p>
        </div>
        <div class="controls">
          <select [(ngModel)]="selectedEventId" (change)="refresh()" class="input">
            @for (ev of events; track ev.id) { <option [ngValue]="ev.id">{{ ev.title }}</option> }
          </select>
          <button type="button" class="btn-secondary" (click)="refresh()">Actualiser</button>
        </div>
      </header>

      @if (stats) {
        <div class="kpi-row">
          <article class="kpi surface"><span class="k-label">Billets actifs</span><strong class="k-val">{{ stats.issued }}</strong></article>
          <article class="kpi surface"><span class="k-label">Entrées validées</span><strong class="k-val ok">{{ stats.validated }}</strong></article>
          <article class="kpi surface"><span class="k-label">Restants attendus</span><strong class="k-val">{{ stats.remaining }}</strong></article>
          <article class="kpi surface"><span class="k-label">Taux d’entrée</span><strong class="k-val accent">{{ stats.ratePercent }} %</strong></article>
        </div>

        <section class="surface gauge-card">
          <div class="gauge-top">
            <h2>Progression des admissions</h2>
            <span>Dernière maj : {{ stats.checkedAt | date:'HH:mm:ss' }}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" [style.width.%]="stats.ratePercent"></div></div>
          <div class="gauge-legend"><span>{{ stats.validated }} validés</span><span>{{ stats.remaining }} restants · {{ stats.cancelled }} annulé(s)</span></div>
        </section>

        <section class="surface chart-card">
          <h2>Affluence par tranche horaire</h2>
          @if (stats.hourlyCheckins.length) {
            <div class="bars">
              @for (b of stats.hourlyCheckins; track b.hour) {
                <div class="bar-col">
                  <div class="col-track">
                    <div class="col-fill" [style.height.%]="barHeight(b.count)"></div>
                  </div>
                  <strong>{{ b.count }}</strong>
                  <span>{{ b.hour }}</span>
                </div>
              }
            </div>
          } @else {
            <p class="muted">Aucune entrée validée pour l’instant sur cet événement.</p>
          }
        </section>
      }
    </section>
  `,
  styles: [`
    .war-room { display: grid; gap: 1.25rem; }
    .wr-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); display: inline-flex; align-items: center; gap: .45rem; }
    .live-dot { width: 9px; height: 9px; border-radius: 50%; background: #d92d20; box-shadow: 0 0 0 4px rgba(217, 45, 32, .18); }
    h1 { margin: .2rem 0 .3rem; font-size: clamp(1.5rem, 3vw, 2.05rem); color: var(--heading-color); }
    h2 { margin: 0; font-size: 1.05rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); font-size: .92rem; }
    .controls { display: flex; flex-wrap: wrap; gap: .55rem; }
    .input { min-height: 40px; padding: .45rem .7rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-secondary { min-height: 40px; padding: 0 .95rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; font-weight: 650; cursor: pointer; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: .85rem; }
    .kpi { padding: 1.15rem; display: grid; gap: .3rem; }
    .k-label { font-size: .78rem; text-transform: uppercase; letter-spacing: .05em; color: var(--text-secondary); font-weight: 700; }
    .k-val { font-size: 2rem; font-weight: 800; color: var(--heading-color); font-variant-numeric: tabular-nums; }
    .k-val.ok { color: #16794f; }
    .k-val.accent { color: var(--primary-color); }
    .gauge-card, .chart-card { padding: 1.25rem; display: grid; gap: .85rem; }
    .gauge-top, .gauge-legend { display: flex; justify-content: space-between; align-items: center; gap: .5rem; font-size: .84rem; color: var(--text-secondary); }
    .bar-track { height: 18px; border-radius: 999px; background: var(--bg-secondary); overflow: hidden; }
    .bar-fill { height: 100%; background: var(--primary-color); transition: width 350ms ease; }
    .bars { display: flex; align-items: flex-end; gap: 1rem; height: 180px; padding-top: .5rem; }
    .bar-col { flex: 1; max-width: 68px; display: grid; justify-items: center; gap: .3rem; font-size: .78rem; }
    .col-track { width: 100%; height: 130px; background: var(--bg-secondary); border-radius: 8px; display: flex; align-items: flex-end; overflow: hidden; }
    .col-fill { width: 100%; background: var(--primary-color); border-radius: 8px 8px 0 0; min-height: 6px; }
    .muted { color: var(--text-secondary); margin: 0; }
  `]
})
export class LiveWarRoomComponent implements OnInit, OnDestroy {
  private readonly eventService = inject(EventService);
  private readonly pro = inject(ProFeaturesService);
  events: Event[] = [];
  selectedEventId: number | null = null;
  stats: LiveStatsDto | null = null;
  private timer?: number;

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 40 }).subscribe({
      next: res => {
        this.events = res.content || [];
        if (this.events.length) {
          this.selectedEventId = this.events[0].id;
          this.refresh();
          this.timer = window.setInterval(() => this.refresh(), 10000);
        }
      }
    });
  }

  ngOnDestroy(): void {
    if (this.timer) window.clearInterval(this.timer);
  }

  refresh(): void {
    if (!this.selectedEventId) return;
    this.pro.liveStats(this.selectedEventId).subscribe({ next: s => (this.stats = s), error: () => {} });
  }

  barHeight(count: number): number {
    const max = Math.max(1, ...(this.stats?.hourlyCheckins.map(h => h.count) ?? [1]));
    return Math.round((count / max) * 100);
  }
}
