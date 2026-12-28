import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { ParticipantDto, ProFeaturesService } from '../../../services/pro-features.service';
import { Event } from '../../../models/event.model';
import { downloadCsv } from '../../../services/download-csv';

@Component({
  selector: 'app-organizer-participants',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="pro-page">
      <header class="head-row">
        <div>
          <p class="eyebrow">LISTES NOMINATIVES</p>
          <h1>Participants &amp; liste d’attente</h1>
          <p class="lead">Filtrez vos spectateurs par statut d’entrée, exportez en CSV et suivez la liste d’attente par tarif.</p>
        </div>
        <button type="button" class="btn-secondary" (click)="exportCsv()" [disabled]="!filtered.length">Exporter CSV</button>
      </header>

      <div class="toolbar surface">
        <select [(ngModel)]="selectedEventId" (change)="load()" class="input">
          @for (ev of events; track ev.id) { <option [ngValue]="ev.id">{{ ev.title }}</option> }
        </select>
        <input [(ngModel)]="search" placeholder="Rechercher nom, e-mail, code..." class="input" />
        <select [(ngModel)]="statusFilter" class="input">
          <option value="ALL">Tous les statuts</option>
          <option value="VALIDATED">Validés (entrés)</option>
          <option value="ISSUED">En attente</option>
          <option value="CANCELLED">Annulés</option>
        </select>
      </div>

      <section class="card surface">
        <h2>Participants ({{ filtered.length }})</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Code billet</th><th>Nom</th><th>E-mail</th><th>Tarif</th><th>Statut</th><th>Validé à</th></tr></thead>
            <tbody>
              @for (p of filtered; track p.id) {
                <tr>
                  <td><code>{{ p.ticketCode }}</code></td>
                  <td>{{ p.customerName }}</td>
                  <td>{{ p.customerEmail }}</td>
                  <td>{{ p.tierName }}</td>
                  <td><span class="pill" [class]="p.status.toLowerCase()">{{ p.status }}</span></td>
                  <td>{{ p.validatedAt ? (p.validatedAt | date:'dd/MM HH:mm') : '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="muted">Aucun participant trouvé pour ce filtre.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="card surface">
        <h2>Liste d’attente ({{ waitlist.length }})</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nom</th><th>E-mail</th><th>Tarif demandé</th><th>Statut</th><th>Inscrit le</th></tr></thead>
            <tbody>
              @for (w of waitlist; track w.id) {
                <tr>
                  <td>{{ w.customer_name }}</td>
                  <td>{{ w.customer_email }}</td>
                  <td>{{ w.tier_name }}</td>
                  <td><span class="pill issued">{{ w.status }}</span></td>
                  <td>{{ w.created_at | date:'dd/MM/yyyy HH:mm' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="muted">Aucune personne en liste d’attente.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `,
  styles: [`
    .pro-page { display: grid; gap: 1.25rem; }
    .head-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 1rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .2rem 0 .3rem; font-size: clamp(1.5rem, 3vw, 2.05rem); color: var(--heading-color); }
    h2 { margin: 0 0 .75rem; font-size: 1.08rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); font-size: .92rem; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .toolbar { padding: .85rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .65rem; }
    .card { padding: 1.15rem; }
    .input { width: 100%; min-height: 40px; padding: .45rem .7rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-secondary { min-height: 40px; padding: 0 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; font-weight: 650; cursor: pointer; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .86rem; }
    th, td { text-align: left; padding: .6rem; border-bottom: 1px solid var(--border-subtle); }
    th { font-size: .74rem; text-transform: uppercase; color: var(--text-secondary); }
    .pill { padding: .18rem .55rem; border-radius: 999px; font-size: .74rem; font-weight: 700; }
    .pill.validated { background: #e3f4e9; color: #165934; }
    .pill.issued { background: #eef1f7; color: #2b446d; }
    .pill.cancelled { background: #fdecec; color: #8f1d1d; }
    .muted { color: var(--text-secondary); }
  `]
})
export class OrganizerParticipantsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly pro = inject(ProFeaturesService);
  events: Event[] = [];
  selectedEventId: number | null = null;
  search = '';
  statusFilter = 'ALL';
  participants: ParticipantDto[] = [];
  waitlist: { id: number; event_id: number; tier_name: string; customer_name: string; customer_email: string; status: string; created_at: string }[] = [];

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 40 }).subscribe({
      next: res => {
        this.events = res.content || [];
        if (this.events.length) {
          this.selectedEventId = this.events[0].id;
          this.load();
        }
      }
    });
  }

  load(): void {
    if (!this.selectedEventId) return;
    this.pro.participantsForEvent(this.selectedEventId).subscribe({ next: p => (this.participants = p), error: () => (this.participants = []) });
    this.pro.waitlistForEvent(this.selectedEventId).subscribe({ next: w => (this.waitlist = w), error: () => (this.waitlist = []) });
  }

  get filtered(): ParticipantDto[] {
    const q = this.search.trim().toLowerCase();
    return this.participants.filter(p => {
      if (this.statusFilter !== 'ALL' && p.status !== this.statusFilter) return false;
      if (!q) return true;
      return `${p.customerName} ${p.customerEmail} ${p.ticketCode} ${p.tierName}`.toLowerCase().includes(q);
    });
  }

  exportCsv(): void {
    const rows = [
      ['Code', 'Nom', 'Email', 'Tarif', 'Statut', 'Validé à'],
      ...this.filtered.map(p => [p.ticketCode, p.customerName, p.customerEmail, p.tierName, p.status, p.validatedAt || ''])
    ];
    downloadCsv(`participants-event-${this.selectedEventId}.csv`, rows);
  }
}
