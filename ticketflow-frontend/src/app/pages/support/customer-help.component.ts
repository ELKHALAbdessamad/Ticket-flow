import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

interface MyIncident {
  id: number;
  category: string;
  referenceCode?: string;
  subject: string;
  description: string;
  status: string;
  resolutionNote?: string;
  assignedTo?: string;
  createdAt: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main id="main-content" class="container help-page" tabindex="-1">
      <header class="help-head">
        <p class="eyebrow">Assistance TicketFlow</p>
        <h1>Aide & signalement d’un problème</h1>
        <p class="subtitle">Ouvrez une demande auprès de notre équipe Support et suivez sa résolution directement ici.</p>
      </header>

      <div class="help-layout">
        <section class="panel" aria-labelledby="new-inc-title">
          <h2 id="new-inc-title">Nouvelle demande</h2>
          <form (ngSubmit)="submit()" class="help-form">
            <div class="form-group">
              <label for="h-cat">Catégorie</label>
              <select id="h-cat" name="category" [(ngModel)]="form.category" class="form-control">
                <option value="BILLET_PDF">Billet PDF / QR code</option>
                <option value="PAIEMENT">Paiement / réservation</option>
                <option value="ACCES_ENTREE">Accès à l’entrée</option>
                <option value="AUTRE">Autre demande</option>
              </select>
            </div>
            <div class="form-group">
              <label for="h-ref">Référence billet ou réservation (optionnelle)</label>
              <input id="h-ref" name="ref" [(ngModel)]="form.referenceCode" placeholder="Ex. TKT-... ou réf. commande" class="form-control">
            </div>
            <div class="form-group">
              <label for="h-sub">Objet</label>
              <input id="h-sub" name="subject" [(ngModel)]="form.subject" required maxlength="150" placeholder="Résumé court de votre problème" class="form-control">
            </div>
            <div class="form-group">
              <label for="h-desc">Description</label>
              <textarea id="h-desc" name="desc" [(ngModel)]="form.description" required rows="4" maxlength="2000" placeholder="Décrivez ce qui s’est passé…" class="form-control"></textarea>
            </div>
            <button type="submit" class="btn btn-primary" [disabled]="submitting || !form.subject.trim() || !form.description.trim()">
              {{ submitting ? 'Envoi…' : 'Envoyer au Support' }}
            </button>
          </form>
          @if (notice) { <p class="notice-ok" role="status">{{ notice }}</p> }
          @if (error) { <p class="error-inline" role="alert">{{ error }}</p> }
        </section>

        <section class="panel" aria-labelledby="my-inc-title">
          <h2 id="my-inc-title">Mes demandes ({{ items.length }})</h2>
          @if (loading) {
            <p class="muted">Chargement…</p>
          } @else if (items.length === 0) {
            <p class="muted">Vous n’avez aucune demande en cours.</p>
          } @else {
            <ul class="my-list">
              @for (item of items; track item.id) {
                <li>
                  <div class="row-top">
                    <strong>#{{ item.id }} · {{ item.subject }}</strong>
                    <span class="status-chip" [ngClass]="'st-' + item.status">{{ statusLabel(item.status) }}</span>
                  </div>
                  <p class="meta">{{ item.createdAt | date:'dd/MM/yyyy HH:mm' }}
                    @if (item.referenceCode) { · Réf : {{ item.referenceCode }} }
                  </p>
                  <p class="desc">{{ item.description }}</p>
                  @if (item.resolutionNote) {
                    <div class="reply">
                      <strong>Réponse Support{{ item.assignedTo ? ' (' + item.assignedTo + ')' : '' }} :</strong>
                      <p>{{ item.resolutionNote }}</p>
                    </div>
                  }
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </main>
  `,
  styles: [`
    .help-page { padding-block: clamp(1.5rem, 3.5vw, 2.75rem) 4rem; display: grid; gap: 1.5rem; }
    .help-head h1 { margin: .3rem 0 .25rem; font-size: clamp(1.65rem, 3.5vw, 2.3rem); color: var(--heading-color); }
    .subtitle { color: var(--text-secondary); font-size: .94rem; }
    .help-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 1.25rem; align-items: start; }
    .panel { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.3rem; display: grid; gap: 1rem; }
    .panel h2 { margin: 0; font-size: 1.05rem; color: var(--heading-color); }
    .help-form { display: grid; gap: .8rem; }
    .my-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
    .my-list li { padding: .9rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); background: var(--bg-secondary); display: grid; gap: .35rem; }
    .row-top { display: flex; justify-content: space-between; align-items: baseline; gap: .5rem; flex-wrap: wrap; }
    .meta { font-size: .78rem; color: var(--text-secondary); margin: 0; }
    .desc { font-size: .88rem; color: var(--text-primary); margin: 0; white-space: pre-line; }
    .reply { margin-top: .35rem; padding: .6rem .75rem; border-left: 3px solid var(--primary-color); background: var(--bg-tint); border-radius: 0 4px 4px 0; font-size: .86rem; }
    .reply p { margin: .2rem 0 0; }
    .status-chip { padding: .15rem .5rem; border-radius: 4px; font-size: .72rem; font-weight: 700; text-transform: uppercase; }
    .st-OPEN { background: var(--warning-bg); color: var(--warning-color); }
    .st-IN_PROGRESS { background: var(--bg-tint); color: var(--primary-color); }
    .st-RESOLVED { background: var(--success-bg); color: var(--success-color); }
    .notice-ok { padding: .6rem .85rem; border-radius: var(--radius-sm); background: var(--success-bg); color: var(--success-color); font-size: .88rem; margin: 0; }
    .error-inline { color: var(--danger-color); font-size: .88rem; margin: 0; }
    .muted { color: var(--text-secondary); font-size: .9rem; margin: 0; }
    @media (max-width: 860px) { .help-layout { grid-template-columns: 1fr; } }
  `]
})
export class CustomerHelpComponent implements OnInit {
  private readonly http = inject(HttpClient);

  items: MyIncident[] = [];
  loading = true;
  submitting = false;
  notice = '';
  error = '';
  form = { category: 'BILLET_PDF', referenceCode: '', subject: '', description: '' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.http.get<MyIncident[]>(`${environment.apiUrl}/api/v1/support/incidents/me`).subscribe({
      next: rows => { this.items = rows; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  submit(): void {
    this.submitting = true;
    this.notice = '';
    this.error = '';
    this.http.post<MyIncident>(`${environment.apiUrl}/api/v1/support/incidents`, this.form).subscribe({
      next: created => {
        this.items = [created, ...this.items];
        this.form = { category: 'BILLET_PDF', referenceCode: '', subject: '', description: '' };
        this.notice = `Votre demande #${created.id} a été transmise à l’équipe Support.`;
        this.submitting = false;
      },
      error: () => {
        this.error = 'Impossible d’envoyer votre demande pour le moment.';
        this.submitting = false;
      }
    });
  }

  statusLabel(status: string): string {
    return ({ OPEN: 'Ouvert', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu' } as Record<string, string>)[status] ?? status;
  }
}
