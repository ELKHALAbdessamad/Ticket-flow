import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

interface SupportIncident {
  id: number;
  customerEmail: string;
  customerName: string;
  referenceCode?: string;
  category: string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  resolutionNote?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

interface TicketDiagnostic {
  ticketCode: string;
  bookingId: number;
  eventId: number;
  eventTitle: string;
  ticketTierName: string;
  status: string;
  maskedCustomerEmail: string;
  issuedAt: string;
  validatedAt?: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main id="main-content" class="container support-page" tabindex="-1">
      <header class="support-head">
        <div>
          <p class="eyebrow">Support client · Lecture seule métier</p>
          <h1>Tableau des incidents & assistance</h1>
          <p class="subtitle">Traitez les demandes clients et diagnostiquez les billets sans accès financier ni modification des rôles.</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="loadIncidents()" [disabled]="loading">Actualiser</button>
      </header>

      <section class="kpi-strip" aria-label="Synthèse des incidents">
        <article class="kpi"><span>Ouverts</span><strong class="warn">{{ countBy('OPEN') }}</strong></article>
        <article class="kpi"><span>En cours</span><strong>{{ countBy('IN_PROGRESS') }}</strong></article>
        <article class="kpi"><span>Résolus</span><strong class="ok">{{ countBy('RESOLVED') }}</strong></article>
        <article class="kpi"><span>Total</span><strong>{{ incidents.length }}</strong></article>
      </section>

      <section class="panel lookup-panel" aria-labelledby="diag-title">
        <h2 id="diag-title">Diagnostic rapide d’un billet (lecture seule)</h2>
        <form (ngSubmit)="lookupTicket()" class="lookup-form">
          <input
            name="ticketCode"
            [(ngModel)]="lookupCode"
            placeholder="Code billet (ex. TKT-E935E30D-0079)"
            class="form-control"
            autocomplete="off">
          <button type="submit" class="btn btn-primary" [disabled]="!lookupCode.trim() || lookupBusy">
            {{ lookupBusy ? 'Recherche…' : 'Vérifier le billet' }}
          </button>
        </form>
        @if (lookupError) {
          <p class="error-inline" role="alert">{{ lookupError }}</p>
        }
        @if (diagnostic; as d) {
          <dl class="diag-grid">
            <div><dt>Code</dt><dd><code>{{ d.ticketCode }}</code></dd></div>
            <div><dt>Événement</dt><dd>{{ d.eventTitle }}</dd></div>
            <div><dt>Tarif</dt><dd>{{ d.ticketTierName }}</dd></div>
            <div><dt>Statut</dt><dd><span class="chip">{{ d.status }}</span></dd></div>
            <div><dt>Titulaire (masqué)</dt><dd>{{ d.maskedCustomerEmail }}</dd></div>
            <div><dt>Émis le</dt><dd>{{ d.issuedAt | date:'dd/MM/yyyy HH:mm' }}</dd></div>
          </dl>
        }
      </section>

      <section class="panel" aria-labelledby="list-title">
        <div class="list-head">
          <h2 id="list-title">Demandes & incidents clients</h2>
          <div class="filter-pills" role="group" aria-label="Filtrer par statut">
            @for (opt of statusFilters; track opt.value) {
              <button type="button" class="pill" [class.active]="statusFilter === opt.value" (click)="statusFilter = opt.value; loadIncidents()">
                {{ opt.label }}
              </button>
            }
          </div>
        </div>

        @if (notice) { <p class="notice-ok" role="status">{{ notice }}</p> }
        @if (error) { <p class="error-inline" role="alert">{{ error }}</p> }

        @if (loading) {
          <p class="muted" role="status">Chargement des incidents…</p>
        } @else if (incidents.length === 0) {
          <p class="muted">Aucun incident trouvé pour ce filtre.</p>
        } @else {
          <div class="incidents-stack">
            @for (inc of incidents; track inc.id) {
              <article class="incident-card">
                <div class="inc-top">
                  <div>
                    <span class="cat-badge">{{ categoryLabel(inc.category) }}</span>
                    <h3>#{{ inc.id }} · {{ inc.subject }}</h3>
                    <p class="inc-meta">{{ inc.customerName }} ({{ inc.customerEmail }}) · {{ inc.createdAt | date:'dd/MM/yyyy HH:mm' }}
                      @if (inc.referenceCode) { · Réf : <code>{{ inc.referenceCode }}</code> }
                    </p>
                  </div>
                  <span class="status-chip" [ngClass]="'st-' + inc.status">{{ statusLabel(inc.status) }}</span>
                </div>
                <p class="inc-desc">{{ inc.description }}</p>

                <div class="inc-actions">
                  <select [(ngModel)]="draftStatus[inc.id]" [attr.aria-label]="'Statut incident ' + inc.id" class="form-control">
                    <option value="OPEN">Ouvert</option>
                    <option value="IN_PROGRESS">En cours</option>
                    <option value="RESOLVED">Résolu</option>
                  </select>
                  <input
                    [(ngModel)]="draftNote[inc.id]"
                    placeholder="Réponse / note de résolution visible par le client…"
                    class="form-control">
                  <button type="button" class="btn btn-primary" (click)="saveIncident(inc)" [disabled]="savingId === inc.id">
                    {{ savingId === inc.id ? 'Enregistrement…' : 'Enregistrer' }}
                  </button>
                </div>
              </article>
            }
          </div>
        }
      </section>
    </main>
  `,
  styles: [`
    .support-page { padding-block: clamp(1.5rem, 3.5vw, 2.5rem) 4rem; display: grid; gap: 1.25rem; }
    .support-head { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border-color); }
    .support-head h1 { margin: .3rem 0 .25rem; font-size: clamp(1.6rem, 3.2vw, 2.2rem); color: var(--heading-color); }
    .subtitle { color: var(--text-secondary); font-size: .92rem; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: .8rem; }
    .kpi { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1rem 1.15rem; display: grid; gap: .25rem; font-variant-numeric: tabular-nums; }
    .kpi span { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--text-secondary); }
    .kpi strong { font-size: 1.75rem; color: var(--heading-color); }
    .kpi .ok { color: var(--success-color); }
    .kpi .warn { color: var(--warning-color); }
    .panel { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.25rem; display: grid; gap: 1rem; }
    .panel h2 { margin: 0; font-size: 1.05rem; color: var(--heading-color); }
    .lookup-form { display: flex; flex-wrap: wrap; gap: .6rem; }
    .lookup-form input { flex: 1 1 16rem; }
    .diag-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: .75rem; margin: 0; padding: .9rem; border-radius: var(--radius-sm); background: var(--bg-secondary); border: 1px solid var(--border-subtle); }
    .diag-grid dt { font-size: .72rem; font-weight: 700; text-transform: uppercase; color: var(--text-secondary); }
    .diag-grid dd { margin: .15rem 0 0; font-size: .9rem; font-weight: 600; color: var(--text-primary); }
    .list-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .6rem; }
    .filter-pills { display: flex; flex-wrap: wrap; gap: .4rem; }
    .pill { padding: .3rem .75rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-secondary); color: var(--text-primary); font: inherit; font-size: .8rem; font-weight: 650; cursor: pointer; }
    .pill.active { background: var(--primary-color); border-color: var(--primary-color); color: #fff; }
    .incidents-stack { display: grid; gap: .85rem; }
    .incident-card { border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 1rem; background: var(--bg-secondary); display: grid; gap: .65rem; }
    .inc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: .75rem; flex-wrap: wrap; }
    .inc-top h3 { margin: .25rem 0 .15rem; font-size: 1rem; color: var(--heading-color); }
    .inc-meta { font-size: .8rem; color: var(--text-secondary); margin: 0; }
    .inc-desc { font-size: .9rem; color: var(--text-primary); margin: 0; white-space: pre-line; }
    .inc-actions { display: grid; grid-template-columns: 10rem minmax(0, 1fr) auto; gap: .55rem; }
    .cat-badge, .chip, .status-chip { display: inline-block; padding: .16rem .5rem; border-radius: 4px; font-size: .72rem; font-weight: 700; text-transform: uppercase; background: var(--bg-tint); color: var(--primary-color); }
    .status-chip.st-OPEN { background: var(--warning-bg); color: var(--warning-color); }
    .status-chip.st-IN_PROGRESS { background: var(--bg-tint); color: var(--primary-color); }
    .status-chip.st-RESOLVED { background: var(--success-bg); color: var(--success-color); }
    .notice-ok { padding: .6rem .85rem; border-radius: var(--radius-sm); background: var(--success-bg); color: var(--success-color); font-size: .88rem; margin: 0; }
    .error-inline { color: var(--danger-color); font-size: .88rem; margin: 0; }
    .muted { color: var(--text-secondary); font-size: .9rem; margin: 0; }
    @media (max-width: 720px) { .inc-actions { grid-template-columns: 1fr; } }
  `]
})
export class SupportDashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly statusFilters = [
    { value: '', label: 'Tous' },
    { value: 'OPEN', label: 'Ouverts' },
    { value: 'IN_PROGRESS', label: 'En cours' },
    { value: 'RESOLVED', label: 'Résolus' }
  ];

  incidents: SupportIncident[] = [];
  statusFilter = '';
  loading = true;
  error = '';
  notice = '';
  savingId: number | null = null;
  draftStatus: Record<number, string> = {};
  draftNote: Record<number, string> = {};

  lookupCode = '';
  lookupBusy = false;
  lookupError = '';
  diagnostic: TicketDiagnostic | null = null;

  ngOnInit(): void {
    this.loadIncidents();
  }

  loadIncidents(): void {
    this.loading = true;
    this.error = '';
    const qs = this.statusFilter ? `?status=${encodeURIComponent(this.statusFilter)}` : '';
    this.http.get<SupportIncident[]>(`${environment.apiUrl}/api/v1/support/incidents${qs}`).subscribe({
      next: rows => {
        this.incidents = rows;
        for (const r of rows) {
          this.draftStatus[r.id] = r.status;
          this.draftNote[r.id] = r.resolutionNote ?? '';
        }
        this.loading = false;
      },
      error: err => {
        this.error = err?.status === 403 ? 'Accès réservé à l’équipe Support ou Administration.' : 'Impossible de charger les incidents.';
        this.loading = false;
      }
    });
  }

  saveIncident(inc: SupportIncident): void {
    this.savingId = inc.id;
    this.notice = '';
    this.error = '';
    this.http.patch<SupportIncident>(`${environment.apiUrl}/api/v1/support/incidents/${inc.id}`, {
      status: this.draftStatus[inc.id] || inc.status,
      resolutionNote: this.draftNote[inc.id] || ''
    }).subscribe({
      next: updated => {
        this.incidents = this.incidents.map(x => x.id === updated.id ? updated : x);
        this.notice = `Incident #${updated.id} mis à jour (${this.statusLabel(updated.status)}).`;
        this.savingId = null;
      },
      error: () => {
        this.error = 'Impossible de mettre à jour cet incident.';
        this.savingId = null;
      }
    });
  }

  lookupTicket(): void {
    const code = this.lookupCode.trim();
    if (!code) return;
    this.lookupBusy = true;
    this.lookupError = '';
    this.diagnostic = null;
    this.http.get<TicketDiagnostic>(`${environment.apiUrl}/api/v1/support/tickets/lookup?code=${encodeURIComponent(code)}`).subscribe({
      next: res => {
        this.diagnostic = res;
        this.lookupBusy = false;
      },
      error: err => {
        this.lookupError = err?.status === 404 ? 'Billet introuvable.' : 'Vérification impossible.';
        this.lookupBusy = false;
      }
    });
  }

  countBy(status: string): number {
    return this.incidents.filter(i => i.status === status).length;
  }

  statusLabel(status: string): string {
    return ({ OPEN: 'Ouvert', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu' } as Record<string, string>)[status] ?? status;
  }

  categoryLabel(cat: string): string {
    return ({ BILLET_PDF: 'Billet PDF', PAIEMENT: 'Paiement', ACCES_ENTREE: 'Accès entrée', AUTRE: 'Autre' } as Record<string, string>)[cat] ?? cat;
  }
}
