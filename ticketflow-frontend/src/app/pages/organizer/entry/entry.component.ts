import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../auth/auth.service';
import { downloadCsv } from '../../../services/download-csv';

interface EntryLookupResponse {
  type: 'INDIVIDUAL' | 'GROUP';
  eventId: number;
  eventTitle: string;
  tierSummary: string;
  status: string;
  totalPlaces: number;
  remainingPlaces: number;
  validatedPlaces: number;
  cancelledPlaces: number;
  canValidateOne: boolean;
  canValidateAll: boolean;
  message: string;
  lastValidatedAt?: string;
}

interface EntryValidationResponse {
  mode: string;
  eventId: number;
  eventTitle: string;
  tierSummary: string;
  consumedCount: number;
  remainingAfter: number;
  validatedAt: string;
  replayed: boolean;
}

interface EntryEventSummary {
  id: number;
  title: string;
  status: string;
  startDateTime: string;
  venue: string;
  accessType: string;
}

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

interface EntryAuditRow {
  id: number;
  mode: string;
  consumedCount: number;
  remainingAfter: number;
  tierSummary: string;
  actorName: string;
  validatedAt: string;
}

interface EntryEventStats {
  eventId: number;
  totalActiveTickets: number;
  validatedCount: number;
  remainingCount: number;
  cancelledCount: number;
  recentScansCount: number;
}

interface LastAttempt {
  kind: 'ok' | 'error' | 'lookup';
  summary: string;
  at: Date;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main id="main-content" class="entry-shell" tabindex="-1">
      <header class="entry-header">
        <span class="role-label">{{ isOrganizer ? 'Organisateur · Contrôle d’entrée' : 'Agent d’entrée' }}</span>
        <h1>Contrôle des entrées</h1>
        <p>Saisissez ou scannez un code pour consulter le billet sans rien consommer, puis confirmez les entrées.</p>
      </header>

      <section class="card event-picker" aria-label="Événements autorisés">
        <div class="picker-top">
          <label for="event-select">Événement actif</label>
          <button
            type="button"
            class="sound-toggle"
            (click)="toggleSound()"
            [attr.aria-pressed]="soundEnabled"
            title="Activer ou couper le signal sonore lors de la validation">
            {{ soundEnabled ? 'Son actif' : 'Son coupé' }}
          </button>
        </div>
        @if (entryEvents.length === 0) {
          <p class="muted">Aucun événement n’est actuellement affecté à ce compte.</p>
        } @else {
          <select id="event-select" [(ngModel)]="selectedEventId" (change)="changeActiveEvent()" [disabled]="busy">
            @for (ev of entryEvents; track ev.id) {
              <option [ngValue]="ev.id">{{ ev.title }} — {{ ev.venue }}</option>
            }
          </select>
        }

        @if (liveStats; as st) {
          <div class="live-strip" aria-label="Compteur en direct des entrées">
            <div class="live-numbers">
              <strong>{{ st.validatedCount }} / {{ st.totalActiveTickets }}</strong>
              <span>entrée{{ st.validatedCount > 1 ? 's' : '' }} validée{{ st.validatedCount > 1 ? 's' : '' }}</span>
              <span class="live-sep">·</span>
              <span>{{ st.remainingCount }} restante{{ st.remainingCount > 1 ? 's' : '' }}</span>
              <button type="button" class="live-refresh" (click)="loadLiveStats()" [disabled]="busy">Actualiser</button>
            </div>
            <div class="live-bar" role="progressbar"
                 [attr.aria-valuenow]="st.validatedCount"
                 [attr.aria-valuemin]="0"
                 [attr.aria-valuemax]="st.totalActiveTickets">
              <div class="live-fill" [style.width.%]="st.totalActiveTickets > 0 ? (st.validatedCount * 100 / st.totalActiveTickets) : 0"></div>
            </div>
          </div>
        }
      </section>

      <section class="card scanner-card" aria-label="Vérifier un billet par code">
        <form (ngSubmit)="lookup()" class="scan-form">
          <div class="field-heading">
            <label for="entry-code">Code du billet ou pass de groupe</label>
            <span class="mode-tag">Saisie prioritaire</span>
          </div>
          <input
            #codeInput
            id="entry-code"
            name="code"
            [(ngModel)]="code"
            (ngModelChange)="resetLookupIfEdited()"
            required
            [readonly]="busy"
            maxlength="220"
            placeholder="Ex. TKT-E935E30D-0079 ou GRP-..."
            autocomplete="off"
            spellcheck="false"
            class="code-input">
          <p class="field-hint">Formats acceptés : <code>TKT-…</code>, <code>TICKET:TKT-…</code>, <code>GRP-…</code>, <code>GROUP:GRP-…</code></p>
          <button type="submit" class="btn-main" [disabled]="busy || !selectedEventId || !code.trim()">
            {{ busy && !lookupResult ? 'Vérification…' : 'Vérifier le code' }}
          </button>
        </form>

        <div class="camera-alt">
          <button type="button" class="btn-camera" (click)="toggleCamera()" [disabled]="busy || !selectedEventId">
            @if (cameraActive) {
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="1"/>
              </svg>
              <span>Arrêter la caméra</span>
            } @else {
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              <span>Utiliser la caméra (optionnel)</span>
            }
          </button>
          <p class="camera-note">Compatible sur mobile ou navigateur avec détection QR. Sur ordinateur, utilisez la saisie par code ci-dessus.</p>
        </div>

        @if (cameraNotice) {
          <p class="notice-inline" role="status">{{ cameraNotice }}</p>
        }

        <div class="camera-box" [hidden]="!cameraActive">
          <video #videoEl autoplay playsinline muted></video>
        </div>

        @if (success) {
          <div class="result-banner banner-ok" role="status">
            <span class="banner-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </span>
            <p>{{ success }}</p>
          </div>
        }
        @if (error) {
          <div class="result-banner banner-err" role="alert">
            <span class="banner-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </span>
            <p>{{ error }}</p>
          </div>
        }

        @if (lookupResult; as res) {
          <article class="lookup-panel" [class.lookup-valid]="res.remainingPlaces > 0" [class.lookup-invalid]="res.remainingPlaces === 0">
            <div class="lookup-head">
              <span class="type-badge">{{ res.type === 'GROUP' ? 'Pass de groupe' : 'Billet individuel' }}</span>
              <span class="state-chip" [class.chip-ok]="res.remainingPlaces > 0" [class.chip-err]="res.remainingPlaces === 0">
                {{ lookupStatusLabel(res.status) }}
              </span>
            </div>

            <h2>{{ res.eventTitle }}</h2>
            <p class="tier">{{ res.tierSummary }}</p>

            <div class="remaining-hero" [class.remaining-empty]="res.remainingPlaces === 0" role="status">
              <span class="big-num">{{ res.remainingPlaces }}</span>
              <div class="remaining-copy">
                <strong>{{ res.remainingPlaces }} place{{ res.remainingPlaces > 1 ? 's' : '' }} restante{{ res.remainingPlaces > 1 ? 's' : '' }} sur {{ res.totalPlaces }}</strong>
                <small>{{ res.validatedPlaces }} déjà validée(s) · {{ res.cancelledPlaces }} annulée(s)</small>
              </div>
            </div>

            <p class="lookup-msg">{{ res.message }}</p>

            <div class="confirm-stack">
              @if (res.canValidateOne) {
                <button
                  type="button"
                  class="btn-confirm-one"
                  (click)="confirm(res.type === 'GROUP' ? 'GROUP_ONE' : 'INDIVIDUAL')"
                  [disabled]="busy">
                  {{ busy ? 'Validation…' : 'Valider 1 entrée' }}
                  @if (!busy && res.remainingPlaces > 1) {
                    <small>Il restera {{ res.remainingPlaces - 1 }} place{{ res.remainingPlaces - 1 > 1 ? 's' : '' }}</small>
                  }
                </button>
              }
              @if (res.canValidateAll) {
                <button
                  type="button"
                  class="btn-confirm-all"
                  (click)="confirm('GROUP_ALL')"
                  [disabled]="busy">
                  {{ busy ? 'Validation…' : 'Valider les ' + res.remainingPlaces + ' entrées restantes' }}
                </button>
              }
              <button type="button" class="btn-next" (click)="nextTicket()" [disabled]="busy">
                Billet suivant →
              </button>
            </div>
          </article>
        } @else if (success || error) {
          <button type="button" class="btn-next standalone-next" (click)="nextTicket()">
            Contrôler le billet suivant →
          </button>
        }

        @if (lastAttempt; as attempt) {
          <div class="last-attempt" [ngClass]="'attempt-' + attempt.kind" role="status">
            <span>Dernière tentative ({{ attempt.at | date:'HH:mm:ss' }})</span>
            <strong>{{ attempt.summary }}</strong>
          </div>
        }

        @if (sessionScans.length > 0) {
          <div style="padding-top:0.55rem;border-top:1px solid #ece5ea;display:grid;gap:0.3rem;">
            <span style="font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#5f5361;">Historique de session ({{ sessionScans.length }})</span>
            <ul style="list-style:none;margin:0;padding:0;display:grid;gap:0.25rem;font-size:0.8rem;font-variant-numeric:tabular-nums;">
              @for (s of sessionScans; track s.at.getTime()) {
                <li style="display:flex;justify-content:space-between;gap:0.5rem;padding:0.25rem 0.45rem;background:#f9f7f8;border-radius:4px;">
                  <span [style.color]="s.kind === 'ok' ? '#1c5c39' : s.kind === 'error' ? '#9e2a2b' : '#5f5361'">{{ s.summary }}</span>
                  <time style="color:#5f5361;white-space:nowrap;">{{ s.at | date:'HH:mm:ss' }}</time>
                </li>
              }
            </ul>
          </div>
        }
      </section>

      @if (isOrganizer && selectedEventId) {
        <section class="card org-panel" aria-labelledby="org-agents-title">
          <div class="org-head">
            <div>
              <h2 id="org-agents-title">Agents d’entrée de l’événement</h2>
              <p class="muted">Créez un agent dédié, affectez un compte existant ou supprimez un agent de cet événement.</p>
            </div>
            <button type="button" class="btn-outline btn-sm" (click)="showCreateAgent = !showCreateAgent">
              {{ showCreateAgent ? 'Fermer' : '+ Créer un agent' }}
            </button>
          </div>

          @if (agentMessage) {
            <p class="result-banner banner-ok" role="status">{{ agentMessage }}</p>
          }

          @if (showCreateAgent) {
            <form class="create-agent-box" (ngSubmit)="createAgentForEvent()">
              <input name="newAgUser" [(ngModel)]="newAgent.username" required minlength="3" maxlength="50" pattern="[A-Za-z0-9._-]+" placeholder="Identifiant (ex: agent.gate1)">
              <input type="email" name="newAgEmail" [(ngModel)]="newAgent.email" required maxlength="255" placeholder="E-mail (ex: gate1@ticketflow)">
              <div class="name-grid">
                <input name="newAgFirst" [(ngModel)]="newAgent.firstName" required maxlength="100" placeholder="Prénom">
                <input name="newAgLast" [(ngModel)]="newAgent.lastName" required maxlength="100" placeholder="Nom">
              </div>
              <input type="password" name="newAgPass" [(ngModel)]="newAgent.password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Mot de passe initial (min. 8 car.)">
              <button type="submit" class="btn-main" [disabled]="busyAgents">
                {{ busyAgents ? 'Création…' : 'Créer et affecter (Agent d’entrée)' }}
              </button>
            </form>
          }

          <div class="assign-row">
            @if (candidates.length > 0) {
              <select [(ngModel)]="selectedCandidateSub" aria-label="Choisir un agent d’entrée">
                <option value="">Choisir un compte Agent d’entrée…</option>
                @for (c of candidates; track c.id) {
                  <option [value]="c.id">{{ c.username }}{{ c.firstName ? ' — ' + c.firstName : '' }}</option>
                }
              </select>
              <button type="button" class="btn-outline" (click)="assignSelectedAgent()" [disabled]="!selectedCandidateSub || busyAgents">
                Affecter
              </button>
            } @else {
              <p class="muted">Aucun compte Agent d’entrée trouvé. Un administrateur doit attribuer ce rôle depuis Utilisateurs.</p>
            }
          </div>

          @if (assignedAgents.length > 0) {
            <ul class="agent-list">
              @for (agent of assignedAgents; track agent.id) {
                <li>
                  <span>{{ agent.agentUsername }}</span>
                  <div class="agent-actions-inline">
                    <button type="button" class="btn-outline btn-sm" (click)="removeAgent(agent.agentSub)" [disabled]="busyAgents">
                      Retirer
                    </button>
                    <button type="button" class="btn-danger-sm" (click)="deleteAgentAccount(agent)" [disabled]="busyAgents">
                      Supprimer
                    </button>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="muted">Aucun agent affecté sur cet événement.</p>
          }

          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <h3 class="audit-title" style="margin:0;">Journal récent des admissions</h3>
            @if (auditRows.length > 0) {
              <button type="button" class="btn-outline btn-sm" (click)="exportAuditCsv()">Exporter CSV</button>
            }
          </div>
          @if (auditRows.length > 0) {
            <ul class="audit-list">
              @for (row of auditRows; track row.id) {
                <li>
                  <strong>{{ row.consumedCount }} entrée(s) · {{ row.tierSummary }}</strong>
                  <span class="audit-meta">{{ row.mode }} · par {{ row.actorName }} · restantes : {{ row.remainingAfter }} · {{ row.validatedAt | date:'dd/MM HH:mm' }}</span>
                </li>
              }
            </ul>
          } @else {
            <p class="muted">Aucune admission enregistrée pour cet événement.</p>
          }
        </section>
      }
    </main>
  `,
  styles: [`
    .entry-shell {
      max-width: 40rem;
      margin: 0 auto;
      padding: clamp(1.25rem, 3.5vw, 2.25rem) 1rem 3.5rem;
      display: grid;
      gap: 1.1rem;
      color: var(--text-primary, #1c161d);
    }
    .entry-header {
      padding-bottom: 1.1rem;
      border-bottom: 1px solid var(--border-color, #e5dde2);
      display: grid;
      gap: .4rem;
    }
    .role-label {
      color: var(--primary-color, #861b5a);
      font-size: .74rem;
      font-weight: 700;
      letter-spacing: .1em;
      text-transform: uppercase;
    }
    .entry-header h1 {
      margin: 0;
      font-size: clamp(1.6rem, 4.5vw, 2.05rem);
      font-weight: 760;
      letter-spacing: -.025em;
      color: var(--plum, #1b1120);
    }
    .entry-header p {
      margin: 0;
      color: var(--text-secondary, #5f5361);
      font-size: .95rem;
      max-width: 36rem;
    }
    .card {
      background: var(--bg-primary, #fff);
      border: 1px solid var(--border-color, #e5dde2);
      border-radius: var(--radius-md, 10px);
      padding: clamp(1.1rem, 3.2vw, 1.5rem);
      display: grid;
      gap: .9rem;
    }
    label {
      font-weight: 650;
      font-size: .88rem;
      color: var(--plum, #1b1120);
    }
    .field-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: .5rem;
      flex-wrap: wrap;
    }
    .mode-tag {
      font-size: .72rem;
      font-weight: 650;
      letter-spacing: .04em;
      text-transform: uppercase;
      color: var(--primary-color, #861b5a);
      background: var(--bg-tint, #f4ecf1);
      padding: .2rem .55rem;
      border-radius: 4px;
    }
    .field-hint {
      margin: 0;
      font-size: .82rem;
      color: var(--text-secondary, #5f5361);
    }
    .field-hint code {
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: .78rem;
      background: var(--bg-secondary, #f9f7f8);
      border: 1px solid var(--border-subtle, #ece5ea);
      border-radius: 4px;
      padding: .06rem .3rem;
      color: var(--plum, #1b1120);
    }
    .code-input, select {
      width: 100%;
      min-height: 48px;
      border: 1px solid var(--control-border, #c5b8c2);
      border-radius: var(--radius-sm, 6px);
      padding: .65rem .85rem;
      font: inherit;
      background: var(--bg-primary, #fff);
      color: var(--text-primary, #1c161d);
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }
    .code-input {
      min-height: 54px;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      font-size: 1.05rem;
      font-weight: 600;
      letter-spacing: .01em;
    }
    .code-input:focus, select:focus {
      outline: none;
      border-color: var(--primary-color, #861b5a);
      box-shadow: 0 0 0 3px rgba(134, 27, 90, .14);
    }
    .scan-form { display: grid; gap: .6rem; }
    button {
      min-height: 46px;
      border: 1px solid transparent;
      border-radius: var(--radius-sm, 6px);
      padding: .65rem 1rem;
      font: inherit;
      font-size: .92rem;
      font-weight: 650;
      cursor: pointer;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: .12rem;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    button:disabled { opacity: .52; cursor: not-allowed; }
    .btn-main {
      min-height: 50px;
      background: var(--primary-color, #861b5a);
      color: #fff;
      font-size: .96rem;
    }
    .btn-main:hover:not(:disabled) { background: var(--primary-hover, #691446); }
    .btn-outline {
      background: var(--bg-primary, #fff);
      color: var(--text-primary, #1c161d);
      border-color: var(--control-border, #c5b8c2);
    }
    .btn-outline:hover:not(:disabled) {
      background: var(--bg-hover, #f5f0f3);
      border-color: #a695a2;
    }
    .camera-alt {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .75rem 1rem;
      flex-wrap: wrap;
      padding-top: .85rem;
      border-top: 1px solid var(--border-subtle, #ece5ea);
    }
    .btn-camera {
      flex-direction: row;
      gap: .45rem;
      min-height: 38px;
      padding: .42rem .8rem;
      background: transparent;
      color: var(--text-secondary, #5f5361);
      border-color: var(--border-color, #e5dde2);
      font-size: .84rem;
      font-weight: 600;
    }
    .btn-camera:hover:not(:disabled) {
      background: var(--bg-hover, #f5f0f3);
      color: var(--plum, #1b1120);
      border-color: var(--control-border, #c5b8c2);
    }
    .camera-note {
      margin: 0;
      font-size: .79rem;
      color: var(--text-secondary, #5f5361);
      flex: 1 1 14rem;
    }
    .camera-box { border-radius: var(--radius-sm, 6px); overflow: hidden; background: var(--plum, #1b1120); }
    video { width: 100%; display: block; aspect-ratio: 4 / 3; object-fit: cover; }
    .notice-inline {
      padding: .65rem .85rem;
      border-radius: var(--radius-sm, 6px);
      background: var(--bg-tint, #f4ecf1);
      border: 1px solid var(--border-color, #e5dde2);
      color: var(--plum, #1b1120);
      font-size: .88rem;
      margin: 0;
    }
    .result-banner {
      display: flex;
      align-items: center;
      gap: .7rem;
      padding: .8rem .95rem;
      border-radius: var(--radius-sm, 6px);
      font-size: .92rem;
      font-weight: 600;
      margin: 0;
    }
    .result-banner p { margin: 0; }
    .banner-icon {
      display: inline-grid;
      place-items: center;
      width: 1.55rem;
      height: 1.55rem;
      flex-shrink: 0;
      border-radius: 50%;
    }
    .banner-ok {
      background: var(--success-bg, #edf7f1);
      color: var(--success-color, #1c5c39);
      border: 1px solid #b8dfc6;
    }
    .banner-ok .banner-icon { background: var(--success-color, #1c5c39); color: #fff; }
    .banner-err {
      background: #fdf4f4;
      color: var(--danger-color, #9e2a2b);
      border: 1px solid #e8bcbc;
    }
    .banner-err .banner-icon { background: var(--danger-color, #9e2a2b); color: #fff; }
    .lookup-panel {
      border-radius: var(--radius-md, 10px);
      padding: 1.15rem;
      display: grid;
      gap: .75rem;
      border: 1px solid var(--border-color, #e5dde2);
      background: var(--bg-secondary, #f9f7f8);
    }
    .lookup-valid { border-color: #96cfa9; background: #f4fbf6; }
    .lookup-invalid { border-color: #e4b4b4; background: #fdf6f6; }
    .lookup-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .4rem; }
    .type-badge {
      background: var(--plum, #1b1120);
      color: #fff;
      padding: .2rem .6rem;
      border-radius: 4px;
      font-size: .74rem;
      font-weight: 700;
      letter-spacing: .03em;
      text-transform: uppercase;
    }
    .state-chip {
      padding: .2rem .6rem;
      border-radius: 4px;
      font-size: .74rem;
      font-weight: 700;
    }
    .chip-ok { background: #dff2e5; color: var(--success-color, #1c5c39); }
    .chip-err { background: #fae1e1; color: var(--danger-color, #9e2a2b); }
    .lookup-panel h2 { margin: 0; font-size: 1.25rem; color: var(--plum, #1b1120); }
    .tier, .lookup-msg { margin: 0; color: var(--text-secondary, #5f5361); font-size: .92rem; }
    .remaining-hero {
      display: flex;
      align-items: center;
      gap: .95rem;
      padding: .95rem 1.05rem;
      border-radius: var(--radius-sm, 6px);
      background: #fff;
      color: var(--success-color, #1c5c39);
      border: 1px solid #b8dfc6;
      font-variant-numeric: tabular-nums;
    }
    .remaining-hero.remaining-empty {
      color: var(--danger-color, #9e2a2b);
      border-color: #e8bcbc;
    }
    .big-num { font-size: 2.5rem; font-weight: 780; line-height: 1; }
    .remaining-copy { display: grid; gap: .15rem; }
    .remaining-copy strong { font-size: 1.02rem; }
    .remaining-copy small { color: var(--text-secondary, #5f5361); font-weight: 500; font-size: .84rem; }
    .confirm-stack { display: grid; gap: .55rem; margin-top: .2rem; }
    .btn-confirm-one {
      min-height: 52px;
      background: var(--success-color, #1c5c39);
      color: #fff;
      font-size: 1rem;
    }
    .btn-confirm-one:hover:not(:disabled) { background: #15462b; }
    .btn-confirm-one small { font-size: .78rem; opacity: .9; font-weight: 500; }
    .btn-confirm-all {
      min-height: 52px;
      background: var(--plum, #1b1120);
      color: #fff;
      font-size: .98rem;
    }
    .btn-confirm-all:hover:not(:disabled) { background: #2d1d35; }
    .btn-next {
      min-height: 42px;
      background: #fff;
      color: var(--text-primary, #1c161d);
      border-color: var(--control-border, #c5b8c2);
      font-size: .88rem;
    }
    .btn-next:hover:not(:disabled) { background: var(--bg-hover, #f5f0f3); }
    .standalone-next { width: 100%; }
    .last-attempt {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: .35rem .75rem;
      padding: .65rem .85rem;
      border-radius: var(--radius-sm, 6px);
      background: var(--bg-secondary, #f9f7f8);
      border: 1px solid var(--border-subtle, #ece5ea);
      font-size: .83rem;
      color: var(--text-secondary, #5f5361);
      font-variant-numeric: tabular-nums;
    }
    .last-attempt strong { color: var(--plum, #1b1120); font-weight: 600; }
    .attempt-ok { border-color: #b8dfc6; }
    .attempt-error { border-color: #e8bcbc; }
    .org-panel h2 { margin: 0; font-size: 1.1rem; color: var(--plum, #1b1120); }
    .audit-title { margin: .4rem 0 0; font-size: .95rem; font-weight: 680; color: var(--plum, #1b1120); }
    .org-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: .6rem; }
    .create-agent-box {
      display: grid;
      gap: .55rem;
      padding: .95rem;
      border-radius: var(--radius-sm, 6px);
      background: var(--bg-secondary, #f9f7f8);
      border: 1px solid var(--border-color, #e5dde2);
    }
    .create-agent-box input {
      width: 100%;
      min-height: 42px;
      padding: .5rem .75rem;
      border: 1px solid var(--control-border, #c5b8c2);
      border-radius: var(--radius-sm, 6px);
      font: inherit;
      background: #fff;
    }
    .create-agent-box input:focus {
      outline: none;
      border-color: var(--primary-color, #861b5a);
      box-shadow: 0 0 0 3px rgba(134, 27, 90, .12);
    }
    .name-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
    .agent-actions-inline { display: flex; gap: .4rem; flex-wrap: wrap; }
    .btn-sm { min-height: 36px; padding: .35rem .75rem; font-size: .84rem; }
    .assign-row { display: flex; flex-wrap: wrap; gap: .55rem; }
    .assign-row select { flex: 1; min-width: 12rem; }
    .agent-list, .audit-list { list-style: none; padding: 0; margin: 0; display: grid; gap: .45rem; }
    .agent-list li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: .5rem;
      padding: .6rem .85rem;
      border: 1px solid var(--border-subtle, #ece5ea);
      border-radius: var(--radius-sm, 6px);
      background: var(--bg-secondary, #f9f7f8);
    }
    .btn-danger-sm {
      min-height: 36px;
      padding: .35rem .75rem;
      background: #fff;
      color: var(--danger-color, #9e2a2b);
      border: 1px solid #e4b4b4;
      border-radius: var(--radius-sm, 6px);
      font-size: .84rem;
    }
    .btn-danger-sm:hover:not(:disabled) { background: #fdf4f4; }
    .audit-list li {
      padding: .6rem .85rem;
      border-left: 3px solid var(--primary-color, #861b5a);
      background: var(--bg-secondary, #f9f7f8);
      border-radius: 0 var(--radius-sm, 6px) var(--radius-sm, 6px) 0;
      display: grid;
      gap: .15rem;
      font-size: .88rem;
      font-variant-numeric: tabular-nums;
    }
    .audit-meta { color: var(--text-secondary, #5f5361); font-size: .8rem; }
    .muted { color: var(--text-secondary, #5f5361); margin: 0; font-size: .88rem; }
    .picker-top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .sound-toggle { min-height: 30px; padding: .2rem .65rem; font-size: .76rem; font-weight: 600; background: #f9f7f8; color: #5f5361; border: 1px solid #e5dde2; border-radius: 999px; }
    .sound-toggle[aria-pressed='true'] { background: #f4ecf1; color: #861b5a; border-color: #861b5a; }
    .live-strip { display: grid; gap: .45rem; padding-top: .7rem; border-top: 1px solid #ece5ea; font-variant-numeric: tabular-nums; }
    .live-numbers { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .45rem; font-size: .85rem; color: #5f5361; }
    .live-numbers strong { font-size: 1rem; color: #1b1120; }
    .live-sep { opacity: .5; }
    .live-refresh { margin-left: auto; min-height: 28px; padding: .15rem .55rem; font-size: .75rem; background: #fff; color: #861b5a; border: 1px solid #e5dde2; border-radius: 4px; }
    .live-bar { height: 6px; border-radius: 999px; background: #ece5ea; overflow: hidden; }
    .live-fill { height: 100%; background: #1c5c39; transition: width 220ms ease; }
    @media (max-width: 520px) {
      .name-grid { grid-template-columns: 1fr; }
      .camera-alt { align-items: flex-start; flex-direction: column; }
    }
  `]
})
export class EntryComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  @ViewChild('videoEl') videoEl?: ElementRef<HTMLVideoElement>;
  @ViewChild('codeInput') codeInput?: ElementRef<HTMLInputElement>;

  code = '';
  busy = false;
  error = '';
  success = '';
  lookupResult: EntryLookupResponse | null = null;
  lastAttempt: LastAttempt | null = null;
  private lastLookupCode = '';
  private pendingIdempotencyKey = '';

  cameraActive = false;
  cameraNotice = '';
  private stream?: MediaStream;
  private scanTimer?: number;

  entryEvents: EntryEventSummary[] = [];
  selectedEventId: number | null = null;
  assignedAgents: AgentAssignment[] = [];
  candidates: AgentCandidate[] = [];
  selectedCandidateSub = '';
  auditRows: EntryAuditRow[] = [];
  busyAgents = false;
  agentMessage = '';
  showCreateAgent = false;
  newAgent = { username: '', email: '', firstName: '', lastName: '', password: '' };
  liveStats: EntryEventStats | null = null;
  sessionScans: LastAttempt[] = [];
  soundEnabled = this.readSoundPreference();

  private pushSessionScan(entry: LastAttempt): void {
    this.lastAttempt = entry;
    this.sessionScans = [entry, ...this.sessionScans].slice(0, 6);
  }

  get isOrganizer(): boolean {
    return this.auth.hasRole('ORGANIZER');
  }

  ngOnInit(): void {
    this.loadEntryEvents();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  lookupStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      ISSUED: 'Valide',
      PARTIALLY_USED: 'Partiellement utilisé',
      VALIDATED: 'Déjà utilisé',
      EXHAUSTED: 'Épuisé',
      CANCELLED: 'Annulé'
    };
    return labels[status] ?? status;
  }

  resetLookupIfEdited(): void {
    if (this.code.trim() !== this.lastLookupCode) {
      this.lookupResult = null;
      this.pendingIdempotencyKey = '';
    }
  }

  nextTicket(): void {
    this.code = '';
    this.error = '';
    this.success = '';
    this.lookupResult = null;
    this.lastLookupCode = '';
    this.pendingIdempotencyKey = '';
    window.setTimeout(() => this.codeInput?.nativeElement?.focus(), 0);
  }

  changeActiveEvent(): void {
    this.stopCamera();
    this.nextTicket();
    this.loadLiveStats();
    this.loadEventAdminPanel();
  }

  toggleSound(): void {
    this.soundEnabled = !this.soundEnabled;
    try { localStorage.setItem('tf_entry_sound', this.soundEnabled ? '1' : '0'); } catch { /* ignore */ }
  }

  private readSoundPreference(): boolean {
    try { return localStorage.getItem('tf_entry_sound') === '1'; } catch { return false; }
  }

  private playTone(ok: boolean): void {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(ok ? 60 : [80, 50, 80]); } catch { /* ignore */ }
    }
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = ok ? 784 : 240;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (ok ? 0.14 : 0.24));
    } catch {
      // ignore audio errors
    }
  }

  loadLiveStats(): void {
    if (!this.selectedEventId) {
      this.liveStats = null;
      return;
    }
    this.http.get<EntryEventStats>(`${environment.apiUrl}/api/v1/entries/events/${this.selectedEventId}/stats`)
      .subscribe({ next: stats => this.liveStats = stats, error: () => this.liveStats = null });
  }

  lookup(): void {
    if (this.busy || !this.selectedEventId) return;
    const activeEventId = this.selectedEventId;
    const raw = this.code.trim();
    if (!raw) return;
    this.busy = true;
    this.error = '';
    this.success = '';
    this.lookupResult = null;
    this.pendingIdempotencyKey = '';
    this.http.post<EntryLookupResponse>(`${environment.apiUrl}/api/v1/entries/lookup`, { code: raw }).subscribe({
      next: res => {
        this.busy = false;
        if (res.eventId !== activeEventId || this.selectedEventId !== activeEventId) {
          this.error = "Ce billet correspond à un autre événement. Sélectionnez son événement pour le contrôler.";
          this.lastAttempt = { kind: 'error', summary: this.error, at: new Date() };
          return;
        }
        this.lookupResult = res;
        this.lastLookupCode = raw;
        this.pendingIdempotencyKey = this.newKey();
        this.lastAttempt = {
          kind: res.remainingPlaces > 0 ? 'lookup' : 'error',
          summary: `${res.eventTitle} · ${res.remainingPlaces}/${res.totalPlaces} restante(s)`,
          at: new Date()
        };
        this.busy = false;
      },
      error: response => {
        this.error = this.mapError(response.status);
        this.pushSessionScan({ kind: 'error', summary: this.error, at: new Date() });
        this.playTone(false);
        this.busy = false;
      }
    });
  }

  confirm(mode: 'INDIVIDUAL' | 'GROUP_ONE' | 'GROUP_ALL'): void {
    if (this.busy || !this.lookupResult || this.lookupResult.eventId !== this.selectedEventId) return;
    this.busy = true;
    this.error = '';
    this.success = '';
    const key = this.pendingIdempotencyKey || this.newKey();
    this.pendingIdempotencyKey = key;
    this.http.post<EntryValidationResponse>(`${environment.apiUrl}/api/v1/entries/validate`, {
      code: this.lastLookupCode,
      mode,
      idempotencyKey: key
    }).subscribe({
      next: result => {
        const suffix = result.remainingAfter > 0
          ? `${result.remainingAfter} place(s) restante(s)`
          : 'Toutes les places ont été validées';
        const replay = result.replayed ? ' · rejeu ignoré' : '';
        this.success = `${result.consumedCount} entrée(s) validée(s) · ${result.eventTitle} · ${suffix}${replay}`;
        this.pushSessionScan({ kind: 'ok', summary: this.success, at: new Date() });
        this.playTone(true);
        this.pendingIdempotencyKey = '';
        this.busy = false;
        this.loadLiveStats();
        if (result.remainingAfter > 0) {
          this.lookupResult = {
            ...this.lookupResult!,
            remainingPlaces: result.remainingAfter,
            validatedPlaces: this.lookupResult!.totalPlaces - this.lookupResult!.cancelledPlaces - result.remainingAfter,
            status: 'PARTIALLY_USED'
          };
        } else {
          this.lookupResult = null;
          this.code = '';
        }
        if (this.isOrganizer && this.selectedEventId === result.eventId) {
          this.loadAudit();
        }
      },
      error: response => {
        this.error = this.mapError(response.status);
        this.pushSessionScan({ kind: 'error', summary: this.error, at: new Date() });
        this.playTone(false);
        this.busy = false;
      }
    });
  }

  async toggleCamera(): Promise<void> {
    if (this.cameraActive) {
      this.stopCamera();
      return;
    }
    this.cameraNotice = '';
    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraNotice = 'Caméra indisponible sur cet appareil. Utilisez le lecteur QR ou la saisie manuelle.';
      return;
    }
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      this.cameraNotice = 'La détection QR par caméra n’est pas supportée par ce navigateur. Utilisez la saisie manuelle ou un lecteur QR.';
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      this.cameraActive = true;
      const video = this.videoEl?.nativeElement;
      if (video) {
        video.srcObject = this.stream;
        await video.play();
        const detector = new Detector({ formats: ['qr_code'] });
        this.scanTimer = window.setInterval(async () => {
          if (!this.cameraActive || !video.videoWidth) return;
          try {
            const codes = await detector.detect(video);
            if (codes?.length && codes[0].rawValue) {
              this.code = codes[0].rawValue;
              this.stopCamera();
              this.lookup();
            }
          } catch {
            // Keep scanning silently on transient frame errors
          }
        }, 450);
      }
    } catch {
      this.cameraNotice = 'Accès à la caméra refusé ou indisponible. Utilisez la saisie manuelle.';
      this.stopCamera();
    }
  }

  private stopCamera(): void {
    this.cameraActive = false;
    if (this.scanTimer !== undefined) {
      window.clearInterval(this.scanTimer);
      this.scanTimer = undefined;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = undefined;
    }
  }

  private loadEntryEvents(): void {
    this.http.get<EntryEventSummary[]>(`${environment.apiUrl}/api/v1/management/events/entry/me`).subscribe({
      next: events => {
        this.entryEvents = events;
        if (events.length > 0 && this.selectedEventId === null) {
          this.selectedEventId = events[0].id;
          this.loadLiveStats();
          this.loadEventAdminPanel();
        }
      },
      error: () => {
        this.entryEvents = [];
      }
    });
  }

  loadEventAdminPanel(): void {
    if (!this.isOrganizer || !this.selectedEventId) return;
    this.agentMessage = '';
    this.http.get<AgentAssignment[]>(`${environment.apiUrl}/api/v1/management/events/${this.selectedEventId}/entry-agents`)
      .subscribe({ next: rows => this.assignedAgents = rows, error: () => this.assignedAgents = [] });
    this.http.get<AgentCandidate[]>(`${environment.apiUrl}/api/v1/management/entry-agents/candidates`)
      .subscribe({ next: rows => this.candidates = rows, error: () => this.candidates = [] });
    this.loadAudit();
  }

  exportAuditCsv(): void {
    if (!this.selectedEventId || !this.auditRows.length) return;
    const rows: (string | number)[][] = [
      ['ID', 'Mode', 'Entrées validées', 'Places restantes', 'Tarif', 'Acteur', 'Date'],
      ...this.auditRows.map(r => [r.id, r.mode, r.consumedCount, r.remainingAfter, r.tierSummary, r.actorName, r.validatedAt])
    ];
    downloadCsv(`admissions-evenement-${this.selectedEventId}.csv`, rows);
  }

  private loadAudit(): void {
    if (!this.selectedEventId) return;
    this.http.get<EntryAuditRow[]>(`${environment.apiUrl}/api/v1/entries/events/${this.selectedEventId}/audit`)
      .subscribe({ next: rows => this.auditRows = rows, error: () => this.auditRows = [] });
  }

  assignSelectedAgent(): void {
    const candidate = this.candidates.find(c => c.id === this.selectedCandidateSub);
    if (!candidate || !this.selectedEventId) return;
    this.busyAgents = true;
    this.agentMessage = '';
    this.http.post<AgentAssignment>(
      `${environment.apiUrl}/api/v1/management/events/${this.selectedEventId}/entry-agents`,
      { agentSub: candidate.id, agentUsername: candidate.username }
    ).subscribe({
      next: () => {
        this.agentMessage = `Agent ${candidate.username} affecté à cet événement.`;
        this.selectedCandidateSub = '';
        this.busyAgents = false;
        this.loadEventAdminPanel();
      },
      error: () => {
        this.error = 'Impossible d’affecter cet agent.';
        this.busyAgents = false;
      }
    });
  }

  removeAgent(agentSub: string): void {
    if (!this.selectedEventId) return;
    this.busyAgents = true;
    this.http.delete(`${environment.apiUrl}/api/v1/management/events/${this.selectedEventId}/entry-agents/${encodeURIComponent(agentSub)}`)
      .subscribe({
        next: () => {
          this.agentMessage = 'Affectation retirée immédiatement.';
          this.busyAgents = false;
          this.loadEventAdminPanel();
        },
        error: () => {
          this.error = 'Impossible de retirer cet agent.';
          this.busyAgents = false;
        }
      });
  }

  createAgentForEvent(): void {
    if (!this.selectedEventId || this.busyAgents) return;
    if (!this.newAgent.username.trim() || !this.newAgent.email.trim()
      || !this.newAgent.firstName.trim() || !this.newAgent.lastName.trim()
      || this.newAgent.password.length < 8) {
      this.error = 'Renseignez tous les champs de l’agent (mot de passe : min. 8 caractères).';
      return;
    }
    this.busyAgents = true;
    this.agentMessage = '';
    this.error = '';
    this.http.post<AgentAssignment>(
      `${environment.apiUrl}/api/v1/management/events/${this.selectedEventId}/entry-agents/create`,
      {
        username: this.newAgent.username.trim(),
        email: this.newAgent.email.trim(),
        firstName: this.newAgent.firstName.trim(),
        lastName: this.newAgent.lastName.trim(),
        password: this.newAgent.password,
        temporaryPassword: true
      }
    ).subscribe({
      next: created => {
        this.agentMessage = `Agent « ${created.agentUsername} » créé et affecté à cet événement.`;
        this.newAgent = { username: '', email: '', firstName: '', lastName: '', password: '' };
        this.showCreateAgent = false;
        this.busyAgents = false;
        this.loadEventAdminPanel();
      },
      error: err => {
        this.error = err.error?.detail || err.error?.message || 'Impossible de créer cet agent d’entrée.';
        this.busyAgents = false;
      }
    });
  }

  deleteAgentAccount(agent: AgentAssignment): void {
    if (!this.selectedEventId || this.busyAgents) return;
    if (!confirm(`Retirer et supprimer l’agent « ${agent.agentUsername} » ?`)) return;
    this.busyAgents = true;
    this.agentMessage = '';
    this.error = '';
    this.http.delete<{ accountDeleted: boolean; message: string }>(
      `${environment.apiUrl}/api/v1/management/events/${this.selectedEventId}/entry-agents/${encodeURIComponent(agent.agentSub)}/account`
    ).subscribe({
      next: result => {
        this.agentMessage = result?.message || 'Agent supprimé.';
        this.busyAgents = false;
        this.loadEventAdminPanel();
      },
      error: err => {
        this.error = err.error?.detail || 'Impossible de supprimer cet agent.';
        this.busyAgents = false;
      }
    });
  }

  private mapError(status: number): string {
    switch (status) {
      case 400: return 'Ce code ne correspond pas à un billet ou pass de groupe TicketFlow valide.';
      case 401: return 'Votre session a expiré. Reconnectez-vous.';
      case 403:
      case 404: return 'Ce code est hors de votre périmètre ou introuvable.';
      case 409: return 'Ce billet a déjà été utilisé, épuisé ou annulé.';
      default: return 'Impossible de contacter le service de contrôle des entrées.';
    }
  }

  private newKey(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `entry-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
