import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProFeaturesService, PromoDto } from '../../../services/pro-features.service';
import { EventService } from '../../../services/event.service';
import { Event } from '../../../models/event.model';

@Component({
  selector: 'app-organizer-promos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="pro-page">
      <header class="pro-head">
        <div>
          <p class="eyebrow">MARKETING &amp; VENTES</p>
          <h1>Codes promo &amp; liens ambassadeurs</h1>
          <p class="lead">Créez des réductions limitées dans le temps et générez des liens de parrainage traqués (UTM).</p>
        </div>
      </header>

      <div class="pro-grid-2">
        <form class="card surface" (ngSubmit)="create()">
          <h2>Nouveau code promo</h2>
          <label>Code (ex. EARLYBIRD)</label>
          <input name="code" [(ngModel)]="form.code" required placeholder="EARLYBIRD" class="input" />
          <div class="row-2">
            <div>
              <label>Réduction (%)</label>
              <input name="pct" type="number" min="1" max="90" [(ngModel)]="form.discountPercent" class="input" />
            </div>
            <div>
              <label>Quota max</label>
              <input name="max" type="number" min="1" [(ngModel)]="form.maxUses" class="input" />
            </div>
          </div>
          <div class="row-2">
            <div>
              <label>Montant min. (€)</label>
              <input name="min" type="number" min="0" [(ngModel)]="form.minAmount" class="input" />
            </div>
            <div>
              <label>Événement (optionnel)</label>
              <select name="ev" [(ngModel)]="form.eventId" class="input">
                <option [ngValue]="null">Tous mes événements</option>
                @for (ev of events; track ev.id) { <option [ngValue]="ev.id">{{ ev.title }}</option> }
              </select>
            </div>
          </div>
          <button type="submit" class="btn-primary" [disabled]="saving">{{ saving ? 'Création…' : 'Créer le code promo' }}</button>
          @if (message) { <p class="ok-msg">{{ message }}</p> }
          @if (error) { <p class="err-msg">{{ error }}</p> }
        </form>

        <div class="card surface">
          <h2>Générateur de lien ambassadeur</h2>
          <label>Événement</label>
          <select [(ngModel)]="refEventId" class="input">
            @for (ev of events; track ev.id) { <option [ngValue]="ev.id">{{ ev.title }}</option> }
          </select>
          <label>Code promoteur</label>
          <input [(ngModel)]="refCode" placeholder="amine, instagram, dj-rabat" class="input" />
          @if (generatedLink) {
            <div class="copy-box">
              <code>{{ generatedLink }}</code>
              <button type="button" class="btn-secondary" (click)="copyLink()">{{ copied ? 'Copié ✓' : 'Copier' }}</button>
            </div>
          }
          <h3 class="sub-h">Clics enregistrés</h3>
          <ul class="mini-list">
            @for (r of referrals; track r.ref_code + r.event_id) {
              <li><span><code>?ref={{ r.ref_code }}</code> (Év. #{{ r.event_id }})</span><strong>{{ r.clicks }} clics</strong></li>
            } @empty {
              <li class="muted">Aucun clic traqué pour le moment.</li>
            }
          </ul>
        </div>
      </div>

      <section class="card surface">
        <h2>Codes promo actifs &amp; historique ({{ promos.length }})</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Code</th><th>Réduction</th><th>Utilisations</th><th>Min.</th><th>Statut</th><th>Action</th></tr>
            </thead>
            <tbody>
              @for (p of promos; track p.id) {
                <tr>
                  <td><strong>{{ p.code }}</strong></td>
                  <td>-{{ p.discount_percent }} %</td>
                  <td>{{ p.used_count }} / {{ p.max_uses }}</td>
                  <td>{{ p.min_amount }} €</td>
                  <td><span class="pill" [class.off]="!isActive(p)">{{ isActive(p) ? 'Actif' : 'Inactif' }}</span></td>
                  <td><button type="button" class="btn-secondary-sm" (click)="toggle(p)">{{ isActive(p) ? 'Désactiver' : 'Activer' }}</button></td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="muted">Aucun code promo créé.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `,
  styles: [`
    .pro-page { display: grid; gap: 1.25rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .2rem 0 .35rem; font-size: clamp(1.5rem, 3vw, 2.05rem); color: var(--heading-color); }
    h2 { margin: 0 0 .8rem; font-size: 1.1rem; color: var(--heading-color); }
    .sub-h { margin: 1rem 0 .5rem; font-size: .92rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); font-size: .93rem; }
    .pro-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 1rem; }
    .card { padding: 1.25rem; display: grid; gap: .6rem; align-content: start; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: .65rem; }
    label { font-size: .82rem; font-weight: 650; color: var(--text-primary); }
    .input { width: 100%; min-height: 40px; padding: .5rem .7rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-primary { min-height: 42px; padding: 0 1.1rem; border: none; border-radius: var(--radius-sm); background: var(--primary-color); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .btn-secondary, .btn-secondary-sm { border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; font-weight: 620; cursor: pointer; padding: .4rem .75rem; }
    .copy-box { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; padding: .6rem .75rem; background: var(--bg-secondary); border-radius: var(--radius-sm); font-size: .8rem; word-break: break-all; }
    .mini-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; font-size: .86rem; }
    .mini-list li { display: flex; justify-content: space-between; gap: .5rem; border-bottom: 1px solid var(--border-subtle); padding-bottom: .35rem; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .88rem; }
    th, td { text-align: left; padding: .65rem .6rem; border-bottom: 1px solid var(--border-subtle); }
    th { font-size: .76rem; text-transform: uppercase; letter-spacing: .04em; color: var(--text-secondary); }
    .pill { padding: .2rem .55rem; border-radius: 999px; font-size: .75rem; font-weight: 700; background: #e3f4e9; color: #165934; }
    .pill.off { background: #f3e8ee; color: #7a2c4f; }
    .ok-msg { margin: 0; color: var(--success-color); font-weight: 600; font-size: .86rem; }
    .err-msg { margin: 0; color: var(--danger-color); font-weight: 600; font-size: .86rem; }
    .muted { color: var(--text-secondary); }
  `]
})
export class OrganizerPromosComponent implements OnInit {
  private readonly pro = inject(ProFeaturesService);
  private readonly eventService = inject(EventService);
  promos: PromoDto[] = [];
  events: Event[] = [];
  referrals: { event_id: number; ref_code: string; clicks: number; updated_at: string }[] = [];
  form = { code: '', discountPercent: 15, maxUses: 100, minAmount: 0, eventId: null as number | null };
  saving = false;
  message = '';
  error = '';
  refEventId: number | null = null;
  refCode = 'amine';
  copied = false;

  ngOnInit(): void {
    this.load();
    this.eventService.searchEvents({ page: 0, size: 40 }).subscribe({
      next: res => {
        this.events = res.content || [];
        if (this.events.length) this.refEventId = this.events[0].id;
      }
    });
  }

  get generatedLink(): string {
    if (!this.refEventId || !this.refCode.trim()) return '';
    return `${window.location.origin}/events/${this.refEventId}?ref=${encodeURIComponent(this.refCode.trim().toLowerCase())}`;
  }

  copyLink(): void {
    navigator.clipboard?.writeText(this.generatedLink).then(() => {
      this.copied = true;
      setTimeout(() => (this.copied = false), 2000);
    });
  }

  load(): void {
    this.pro.myPromos().subscribe({ next: p => (this.promos = p), error: () => {} });
    this.pro.myReferrals().subscribe({ next: r => (this.referrals = r), error: () => {} });
  }

  create(): void {
    if (!this.form.code.trim()) return;
    this.saving = true; this.error = ''; this.message = '';
    this.pro.createPromo(this.form).subscribe({
      next: created => {
        this.saving = false;
        this.message = `Code ${created.code} (-${created.discount_percent} %) créé !`;
        this.form.code = '';
        this.load();
      },
      error: err => {
        this.saving = false;
        this.error = err.error?.detail || err.error?.message || 'Impossible de créer ce code promo.';
      }
    });
  }

  toggle(p: PromoDto): void {
    this.pro.togglePromo(p.id).subscribe({ next: () => this.load() });
  }

  isActive(p: PromoDto): boolean {
    return p.active === true || p.active === 1;
  }
}
