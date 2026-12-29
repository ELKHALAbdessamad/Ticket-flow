import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { Event } from '../../../models/event.model';
import { EventService } from '../../../services/event.service';

interface AgentAssignment {
  id: number;
  eventId: number;
  agentSub: string;
  agentUsername: string;
  assignedAt: string;
}

interface AgentCandidate {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
}

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <section class="org-event-detail">
      <div class="top-bar">
        <a routerLink="/organizer/my-events" class="back-link">← Mes événements</a>
        <div class="top-actions" *ngIf="event as item">
          <a *ngIf="item.status === 'DRAFT'" [routerLink]="['/organizer/event-form', item.id]" class="btn-secondary">Modifier le brouillon</a>
          <a routerLink="/organizer/entrees" class="btn-primary">Contrôle des entrées</a>
        </div>
      </div>

      @if (loading) { <p class="state-box" role="status">Chargement…</p> }
      @if (error) { <p class="error-box" role="alert">{{ error }}</p> }

      @if (event; as item) {
        <article class="detail-card">
          <header class="detail-head">
            <span class="status-badge" [ngClass]="'st-' + item.status.toLowerCase()">{{ getStatusLabel(item.status) }}</span>
            <h1>{{ item.title }}</h1>
            <p class="desc">{{ item.description }}</p>
          </header>

          <dl class="meta-grid">
            <div><dt>Catégorie</dt><dd>{{ item.category.name }}</dd></div>
            <div><dt>Lieu</dt><dd>{{ item.venue.name }}, {{ item.venue.city }}</dd></div>
            <div><dt>Date & heure</dt><dd>{{ item.startDateTime | date:'dd/MM/yyyy à HH:mm' }}</dd></div>
            <div><dt>Capacité totale</dt><dd>{{ item.capacity }} places</dd></div>
          </dl>

          <h2>Types de billets</h2>
          <div class="tier-list">
            @for (tier of item.ticketTiers; track tier.id) {
              <div class="tier-row">
                <strong>{{ tier.name }}</strong>
                <span>{{ tier.price | currency:'EUR':'symbol':'1.2-2':'fr' }}</span>
                <span class="qty">{{ tier.quantity }} places</span>
              </div>
            } @empty {
              <p class="muted">Aucun type de billet configuré.</p>
            }
          </div>
        </article>

        <article class="detail-card" aria-labelledby="agents-heading">
          <header class="agents-head">
            <div>
              <h2 id="agents-heading">Agents d’entrée de cet événement</h2>
              <p class="muted">Créez un nouvel <strong>Agent d’entrée</strong> dédié à cet événement, affectez un agent existant, retirez son accès ou supprimez son compte.</p>
            </div>
            <button type="button" class="btn-secondary" (click)="showCreateForm = !showCreateForm">
              {{ showCreateForm ? 'Fermer le formulaire' : '+ Créer un agent d’entrée' }}
            </button>
          </header>

          @if (agentMessage) { <p class="ok-box" role="status">{{ agentMessage }}</p> }
          @if (agentError) { <p class="error-box" role="alert">{{ agentError }}</p> }

          @if (showCreateForm) {
            <form class="create-agent-form" (ngSubmit)="createAgent()">
              <h3>Nouveau compte Agent d’entrée</h3>
              <p class="muted">Rôle attribué automatiquement : <strong>Agent d’entrée</strong> (affecté immédiatement à cet événement).</p>
              <div class="form-grid">
                <div>
                  <label for="ag-username">Identifiant *</label>
                  <input id="ag-username" name="agUsername" [(ngModel)]="newAgent.username" required minlength="3" maxlength="50" pattern="[A-Za-z0-9._-]+" placeholder="ex: agent.scene2">
                </div>
                <div>
                  <label for="ag-email">Adresse e-mail *</label>
                  <input id="ag-email" type="email" name="agEmail" [(ngModel)]="newAgent.email" required maxlength="255" placeholder="ex: agent.scene2@ticketflow">
                </div>
                <div>
                  <label for="ag-first">Prénom *</label>
                  <input id="ag-first" name="agFirst" [(ngModel)]="newAgent.firstName" required maxlength="100">
                </div>
                <div>
                  <label for="ag-last">Nom *</label>
                  <input id="ag-last" name="agLast" [(ngModel)]="newAgent.lastName" required maxlength="100">
                </div>
              </div>
              <div>
                <label for="ag-pass">Mot de passe initial (min. 8 caractères) *</label>
                <input id="ag-pass" type="password" name="agPass" [(ngModel)]="newAgent.password" required minlength="8" maxlength="128" autocomplete="new-password">
              </div>
              <label class="checkbox-row">
                <input type="checkbox" name="agTemp" [(ngModel)]="newAgent.temporaryPassword">
                <span>Demander un changement de mot de passe à la première connexion</span>
              </label>
              <div class="form-actions">
                <button type="submit" class="btn-primary" [disabled]="busyAgents">
                  {{ busyAgents ? 'Création…' : 'Créer et affecter' }}
                </button>
              </div>
            </form>
          }

          <div class="assign-bar">
            @if (candidates.length > 0) {
              <select [(ngModel)]="selectedCandidateSub" aria-label="Sélectionner un agent d’entrée éligible">
                <option value="">Affecter un agent existant…</option>
                @for (c of candidates; track c.id) {
                  <option [value]="c.id">{{ c.username }}{{ c.firstName ? ' — ' + c.firstName : '' }}</option>
                }
              </select>
              <button type="button" class="btn-primary" (click)="assignAgent()" [disabled]="!selectedCandidateSub || busyAgents">
                Affecter
              </button>
            } @else {
              <p class="muted">Aucun autre compte Agent d’entrée existant.</p>
            }
          </div>

          @if (assignedAgents.length > 0) {
            <ul class="agent-list">
              @for (agent of assignedAgents; track agent.id) {
                <li>
                  <div>
                    <strong>{{ agent.agentUsername }}</strong>
                    <small>Affecté le {{ agent.assignedAt | date:'dd/MM/yyyy à HH:mm' }}</small>
                  </div>
                  <div class="agent-row-actions">
                    <button type="button" class="btn-secondary btn-sm" (click)="removeAgent(agent.agentSub)" [disabled]="busyAgents">
                      Retirer
                    </button>
                    <button type="button" class="btn-remove" (click)="deleteAgentAccount(agent)" [disabled]="busyAgents">
                      Supprimer
                    </button>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="muted">Aucun agent affecté pour le moment. En tant que propriétaire, vous pouvez toujours contrôler les entrées de cet événement.</p>
          }
        </article>
      }
    </section>
  `,
  styles: [`
    .org-event-detail { max-width: 60rem; margin: 0 auto; display: grid; gap: 1.25rem; }
    .top-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .75rem; }
    .top-actions { display: flex; flex-wrap: wrap; gap: .6rem; }
    .back-link { color: #741653; font-weight: 700; text-decoration: none; }
    .detail-card { background: #fff; border: 1px solid #e6d5e3; border-radius: 1.15rem; padding: clamp(1rem, 3.5vw, 1.85rem); box-shadow: 0 4px 16px rgba(40, 19, 46, .06); }
    .detail-head h1 { margin: .5rem 0 .45rem; font-size: clamp(1.5rem, 3.5vw, 2.2rem); color: #28132e; }
    .desc { color: #604b64; white-space: pre-line; margin: 0; }
    .status-badge { display: inline-block; padding: .22rem .65rem; border-radius: 999px; font-size: .78rem; font-weight: 750; }
    .st-published { background: #e1f4e7; color: #154d2d; }
    .st-draft { background: #fff3e0; color: #8a3b00; }
    .st-closed, .st-cancelled { background: #fdecec; color: #8f1d1d; }
    .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: .85rem; margin: 1.25rem 0; padding: 1rem; border-radius: .75rem; background: #f9f2f8; }
    dt { font-size: .8rem; font-weight: 700; color: #604b64; text-transform: uppercase; letter-spacing: .04em; }
    dd { margin: .2rem 0 0; font-weight: 700; color: #28132e; }
    h2 { margin: 0 0 .5rem; color: #741653; font-size: 1.2rem; }
    h3 { margin: 0; color: #28132e; font-size: 1.02rem; }
    .tier-list { display: grid; gap: .5rem; }
    .tier-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem; padding: .7rem .9rem; border: 1px solid #e6d5e3; border-radius: .65rem; }
    .qty { color: #604b64; font-weight: 600; }
    .agents-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: .75rem; margin-bottom: 1rem; }
    .create-agent-form { display: grid; gap: .75rem; padding: 1rem; border-radius: .85rem; background: #fbf4f9; border: 1.5px solid #dfc7da; margin-bottom: 1rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .65rem; }
    .create-agent-form label { display: block; font-size: .85rem; font-weight: 700; color: #28132e; margin-bottom: .25rem; }
    .create-agent-form input:not([type='checkbox']) { width: 100%; min-height: 42px; padding: .5rem .7rem; border: 1.5px solid #c9b2c6; border-radius: .5rem; font: inherit; background: #fff; }
    .checkbox-row { display: flex !important; align-items: center; gap: .5rem; font-weight: 500 !important; }
    .form-actions { display: flex; justify-content: flex-end; }
    .assign-bar { display: flex; flex-wrap: wrap; gap: .6rem; margin-bottom: 1rem; }
    select { flex: 1; min-width: 14rem; min-height: 44px; border: 1.5px solid #c9b2c6; border-radius: .55rem; padding: .5rem .8rem; font: inherit; background: #fff; }
    .btn-primary, .btn-secondary, .btn-remove { min-height: 42px; padding: .55rem 1rem; border-radius: .55rem; font: inherit; font-weight: 650; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; border: none; }
    .btn-primary { background: #93216b; color: #fff; }
    .btn-primary:hover:not(:disabled) { background: #741653; }
    .btn-secondary { background: #fff; color: #741653; border: 1.5px solid #93216b; }
    .btn-sm { min-height: 36px; padding: .35rem .75rem; font-size: .88rem; }
    .btn-remove { background: #fdecec; color: #8f1d1d; border: 1px solid #e6b8b8; min-height: 36px; padding: .35rem .75rem; font-size: .88rem; }
    .agent-list { list-style: none; padding: 0; margin: 0; display: grid; gap: .55rem; }
    .agent-list li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; padding: .7rem .9rem; border: 1px solid #e6d5e3; border-radius: .65rem; background: #fbf4f9; }
    .agent-list li div:first-child { display: grid; gap: .15rem; }
    .agent-row-actions { display: flex; flex-wrap: wrap; gap: .45rem; }
    .agent-list small { color: #604b64; }
    .muted { color: #604b64; margin: 0; font-size: .92rem; }
    .ok-box { padding: .7rem .95rem; border-radius: .55rem; background: #e1f4e7; color: #154d2d; font-weight: 600; margin-bottom: .75rem; }
    .error-box { padding: .7rem .95rem; border-radius: .55rem; background: #fdecec; color: #8f1d1d; font-weight: 600; margin-bottom: .75rem; }
    .state-box { padding: 1.25rem; color: #604b64; text-align: center; }
  `]
})
export class EventDetailComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);

  event?: Event;
  loading = true;
  error = '';

  assignedAgents: AgentAssignment[] = [];
  candidates: AgentCandidate[] = [];
  selectedCandidateSub = '';
  busyAgents = false;
  agentMessage = '';
  agentError = '';
  showCreateForm = false;
  newAgent = { username: '', email: '', firstName: '', lastName: '', password: '', temporaryPassword: true };

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    const service = inject(EventService);
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.error = 'Identifiant d’événement invalide.';
      this.loading = false;
      return;
    }
    service.getManagedEvent(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: event => {
        this.event = event;
        this.loading = false;
        this.loadAgents(event.id);
      },
      error: () => {
        this.error = 'Événement indisponible pour ce compte.';
        this.loading = false;
      }
    });
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      DRAFT: 'Brouillon', PUBLISHED: 'Publié', CLOSED: 'Clôturé', CANCELLED: 'Annulé'
    };
    return labels[status] ?? status;
  }

  private loadAgents(eventId: number): void {
    this.http.get<AgentAssignment[]>(`${environment.apiUrl}/api/v1/management/events/${eventId}/entry-agents`)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: rows => this.assignedAgents = rows, error: () => this.assignedAgents = [] });
    this.http.get<AgentCandidate[]>(`${environment.apiUrl}/api/v1/management/entry-agents/candidates`)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: rows => this.candidates = rows, error: () => this.candidates = [] });
  }

  createAgent(): void {
    const event = this.event;
    if (!event || this.busyAgents) return;
    if (!this.newAgent.username.trim() || !this.newAgent.email.trim()
      || !this.newAgent.firstName.trim() || !this.newAgent.lastName.trim()
      || this.newAgent.password.length < 8) {
      this.agentError = 'Renseignez tous les champs (mot de passe : minimum 8 caractères).';
      return;
    }
    this.busyAgents = true;
    this.agentMessage = '';
    this.agentError = '';
    this.http.post<AgentAssignment>(
      `${environment.apiUrl}/api/v1/management/events/${event.id}/entry-agents/create`,
      {
        username: this.newAgent.username.trim(),
        email: this.newAgent.email.trim(),
        firstName: this.newAgent.firstName.trim(),
        lastName: this.newAgent.lastName.trim(),
        password: this.newAgent.password,
        temporaryPassword: this.newAgent.temporaryPassword
      }
    ).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: created => {
        this.agentMessage = `Agent « ${created.agentUsername} » créé et affecté à cet événement.`;
        this.newAgent = { username: '', email: '', firstName: '', lastName: '', password: '', temporaryPassword: true };
        this.showCreateForm = false;
        this.busyAgents = false;
        this.loadAgents(event.id);
      },
      error: err => {
        this.agentError = err.error?.detail || err.error?.message || 'Impossible de créer cet agent d’entrée.';
        this.busyAgents = false;
      }
    });
  }

  assignAgent(): void {
    const event = this.event;
    const candidate = this.candidates.find(c => c.id === this.selectedCandidateSub);
    if (!event || !candidate || this.busyAgents) return;
    this.busyAgents = true;
    this.agentMessage = '';
    this.agentError = '';
    this.http.post<AgentAssignment>(
      `${environment.apiUrl}/api/v1/management/events/${event.id}/entry-agents`,
      { agentSub: candidate.id, agentUsername: candidate.username }
    ).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.agentMessage = `${candidate.username} est désormais affecté à cet événement.`;
        this.selectedCandidateSub = '';
        this.busyAgents = false;
        this.loadAgents(event.id);
      },
      error: () => {
        this.agentError = 'Impossible d’affecter cet agent.';
        this.busyAgents = false;
      }
    });
  }

  removeAgent(agentSub: string): void {
    const event = this.event;
    if (!event || this.busyAgents) return;
    this.busyAgents = true;
    this.agentMessage = '';
    this.agentError = '';
    this.http.delete(
      `${environment.apiUrl}/api/v1/management/events/${event.id}/entry-agents/${encodeURIComponent(agentSub)}`
    ).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.agentMessage = 'Affectation retirée immédiatement.';
        this.busyAgents = false;
        this.loadAgents(event.id);
      },
      error: () => {
        this.agentError = 'Impossible de retirer cet agent.';
        this.busyAgents = false;
      }
    });
  }

  deleteAgentAccount(agent: AgentAssignment): void {
    const event = this.event;
    if (!event || this.busyAgents) return;
    if (!confirm(`Retirer et supprimer l’agent « ${agent.agentUsername} » ? (Si ce compte est affecté à un autre événement, seule cette affectation sera retirée.)`)) return;
    this.busyAgents = true;
    this.agentMessage = '';
    this.agentError = '';
    this.http.delete<{ accountDeleted: boolean; message: string }>(
      `${environment.apiUrl}/api/v1/management/events/${event.id}/entry-agents/${encodeURIComponent(agent.agentSub)}/account`
    ).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: result => {
        this.agentMessage = result?.message || 'Agent supprimé.';
        this.busyAgents = false;
        this.loadAgents(event.id);
      },
      error: err => {
        this.agentError = err.error?.detail || 'Impossible de supprimer cet agent.';
        this.busyAgents = false;
      }
    });
  }
}
