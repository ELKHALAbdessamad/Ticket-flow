import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { ProFeaturesService } from '../../../services/pro-features.service';
import { Event } from '../../../models/event.model';

@Component({
  selector: 'app-admin-moderation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="mod-page">
      <header>
        <p class="eyebrow">GOUVERNANCE &amp; CONFORMITÉ</p>
        <h1>Modération &amp; signalements</h1>
        <p class="lead">Signalez, suspendez ou réhabilitez un événement avec un motif obligatoire tracé dans le journal d’audit.</p>
      </header>

      <form class="card surface" (ngSubmit)="submit()">
        <h2>Nouvelle décision de modération</h2>
        <div class="row-2">
          <select name="ev" [(ngModel)]="eventId" class="input" required>
            @for (ev of events; track ev.id) { <option [ngValue]="ev.id">#{{ ev.id }} — {{ ev.title }}</option> }
          </select>
          <select name="action" [(ngModel)]="action" class="input">
            <option value="FLAGGED">Signaler (avertissement)</option>
            <option value="SUSPENDED">Suspendre la vente</option>
            <option value="REINSTATED">Réhabiliter</option>
          </select>
        </div>
        <textarea name="reason" [(ngModel)]="reason" rows="3" class="input" placeholder="Motif obligatoire (ex. informations lieu incohérentes, signalement client)..." required></textarea>
        <button type="submit" class="btn-primary" [disabled]="saving">{{ saving ? 'Enregistrement…' : 'Enregistrer la décision' }}</button>
        @if (status) { <p class="ok-msg">{{ status }}</p> }
      </form>

      <section class="card surface">
        <h2>Journal des décisions ({{ logs.length }})</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Événement</th><th>Action</th><th>Motif</th><th>Admin</th></tr></thead>
            <tbody>
              @for (l of logs; track l.id) {
                <tr>
                  <td>{{ l.created_at | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td>#{{ l.event_id }} — {{ l.event_title }}</td>
                  <td><span class="pill" [class]="l.action.toLowerCase()">{{ l.action }}</span></td>
                  <td>{{ l.reason }}</td>
                  <td>{{ l.admin_name }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="muted">Aucune décision enregistrée.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `,
  styles: [`
    .mod-page { display: grid; gap: 1.25rem; padding: 1.5rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .2rem 0 .3rem; font-size: 1.75rem; color: var(--heading-color); }
    h2 { margin: 0 0 .7rem; font-size: 1.05rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); font-size: .92rem; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .card { padding: 1.25rem; display: grid; gap: .65rem; }
    .row-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .65rem; }
    .input { width: 100%; padding: .55rem .7rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-primary { justify-self: start; min-height: 40px; padding: 0 1.15rem; border: none; border-radius: var(--radius-sm); background: var(--primary-color); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .86rem; }
    th, td { text-align: left; padding: .6rem; border-bottom: 1px solid var(--border-subtle); }
    th { font-size: .74rem; text-transform: uppercase; color: var(--text-secondary); }
    .pill { padding: .18rem .55rem; border-radius: 999px; font-size: .72rem; font-weight: 700; }
    .pill.flagged { background: #fff4e5; color: #8a4b08; }
    .pill.suspended { background: #fdecec; color: #8f1d1d; }
    .pill.reinstated { background: #e3f4e9; color: #165934; }
    .ok-msg { margin: 0; color: var(--success-color); font-weight: 600; font-size: .86rem; }
    .muted { color: var(--text-secondary); }
  `]
})
export class AdminModerationComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly pro = inject(ProFeaturesService);
  events: Event[] = [];
  logs: { id: number; event_id: number; event_title: string; action: string; reason: string; admin_name: string; created_at: string }[] = [];
  eventId: number | null = null;
  action = 'FLAGGED';
  reason = '';
  saving = false;
  status = '';

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 50 }).subscribe({
      next: res => {
        this.events = res.content || [];
        if (this.events.length) this.eventId = this.events[0].id;
      }
    });
    this.loadLogs();
  }

  private loadLogs(): void {
    this.pro.listModeration().subscribe({ next: l => (this.logs = l), error: () => {} });
  }

  submit(): void {
    const ev = this.events.find(e => e.id === this.eventId);
    if (!ev || !this.reason.trim()) return;
    this.saving = true; this.status = '';
    this.pro.addModeration({ eventId: ev.id, eventTitle: ev.title, action: this.action, reason: this.reason.trim() }).subscribe({
      next: () => {
        this.saving = false;
        this.reason = '';
        this.status = 'Décision enregistrée dans le journal de modération.';
        this.loadLogs();
      },
      error: () => (this.saving = false)
    });
  }
}
