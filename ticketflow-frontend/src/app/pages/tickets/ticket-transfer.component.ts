import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DynamicQrDto, ProFeaturesService } from '../../services/pro-features.service';

@Component({
  selector: 'app-ticket-transfer',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main id="main-content" class="transfer-page container" tabindex="-1">
      <a routerLink="/billets" class="back-link">← Retour à mes billets</a>
      <header>
        <p class="eyebrow">ANTI-FRAUDE &amp; CESSION</p>
        <h1>Transfert &amp; QR dynamique</h1>
        <p class="lead">Cédez ce billet en toute sécurité : l’ancien code QR est immédiatement invalidé et un nouveau code unique est émis.</p>
      </header>

      <div class="grid-2">
        <section class="card surface">
          <h2>QR dynamique anti-capture (HMAC 30 s)</h2>
          @if (dyn) {
            <div class="dyn-box">
              <div class="dyn-code">{{ dyn.dynamicToken }}</div>
              <div class="dyn-bar"><div class="dyn-fill" [style.width.%]="(dyn.expiresInSeconds / dyn.windowSeconds) * 100"></div></div>
              <p class="dyn-meta">Statut : <strong>{{ dyn.status }}</strong> · Renouvellement dans <strong>{{ dyn.expiresInSeconds }} s</strong></p>
            </div>
          } @else {
            <p class="muted">Chargement du jeton rotatif…</p>
          }
          <p class="note">Inspiré de DICE / SafeTix : toute capture d’écran expire automatiquement au bout de 30 secondes.</p>
        </section>

        <form class="card surface" (ngSubmit)="submitTransfer()">
          <h2>Transférer ce billet à un proche</h2>
          <label for="rec-name">Nom complet du bénéficiaire</label>
          <input id="rec-name" name="recipientName" [(ngModel)]="recipientName" class="input" placeholder="Ex. Nadia Benali" required />
          <label for="rec-email">Adresse e-mail du bénéficiaire</label>
          <input id="rec-email" name="recipientEmail" type="email" [(ngModel)]="recipientEmail" class="input" placeholder="nadia@exemple.ma" required />
          <button type="submit" class="btn-primary" [disabled]="submitting">{{ submitting ? 'Transfert…' : 'Transférer et invalider mon ancien QR' }}</button>
          @if (result) {
            <div class="ok-box">
              <strong>Transfert réussi !</strong>
              <div>Ancien code invalidé : <code>{{ result.oldCodeInvalidated }}</code></div>
              <div>Nouveau code émis : <code>{{ result.newTicketCode }}</code></div>
              <div>Destinataire : {{ result.recipientEmail }}</div>
            </div>
          }
          @if (error) { <p class="err-msg">{{ error }}</p> }
        </form>
      </div>
    </main>
  `,
  styles: [`
    .transfer-page { padding-block: clamp(1.75rem, 4vw, 3rem); display: grid; gap: 1.25rem; }
    .back-link { color: var(--primary-color); font-weight: 620; text-decoration: none; font-size: .88rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .25rem 0 .35rem; font-size: clamp(1.7rem, 3.5vw, 2.3rem); color: var(--heading-color); }
    h2 { margin: 0 0 .65rem; font-size: 1.1rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); max-width: 60ch; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 1.15rem; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .card { padding: 1.35rem; display: grid; gap: .65rem; align-content: start; }
    .dyn-box { padding: 1.1rem; border-radius: var(--radius-sm); background: var(--plum); color: #fff; display: grid; gap: .65rem; text-align: center; }
    .dyn-code { font-family: ui-monospace, monospace; font-size: 1.15rem; font-weight: 800; letter-spacing: .06em; color: var(--pink); }
    .dyn-bar { height: 6px; border-radius: 999px; background: rgba(255, 255, 255, .18); overflow: hidden; }
    .dyn-fill { height: 100%; background: var(--pink); transition: width 1s linear; }
    .dyn-meta { margin: 0; font-size: .82rem; color: rgba(255, 255, 255, .86); }
    label { font-size: .83rem; font-weight: 650; }
    .input { width: 100%; min-height: 42px; padding: .5rem .75rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-primary { min-height: 44px; padding: 0 1.2rem; border: none; border-radius: var(--radius-sm); background: var(--primary-color); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .ok-box { padding: .85rem; border-radius: var(--radius-sm); background: #eef7f1; border: 1px solid #a7d5b8; color: #175c34; display: grid; gap: .25rem; font-size: .86rem; }
    .err-msg { margin: 0; color: var(--danger-color); font-weight: 600; font-size: .86rem; }
    .note, .muted { margin: 0; font-size: .84rem; color: var(--text-secondary); }
  `]
})
export class TicketTransferComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly pro = inject(ProFeaturesService);
  ticketId = 0;
  dyn: DynamicQrDto | null = null;
  recipientName = '';
  recipientEmail = '';
  submitting = false;
  result: { oldCodeInvalidated: string; newTicketCode: string; recipientEmail: string } | null = null;
  error = '';
  private timer?: number;

  ngOnInit(): void {
    this.ticketId = Number(this.route.snapshot.paramMap.get('id') || 0);
    if (this.ticketId) {
      this.refreshDyn();
      this.timer = window.setInterval(() => {
        if (this.dyn && this.dyn.expiresInSeconds > 1) {
          this.dyn = { ...this.dyn, expiresInSeconds: this.dyn.expiresInSeconds - 1 };
        } else {
          this.refreshDyn();
        }
      }, 1000);
    }
  }

  ngOnDestroy(): void {
    if (this.timer) window.clearInterval(this.timer);
  }

  private refreshDyn(): void {
    this.pro.dynamicQr(this.ticketId).subscribe({ next: d => (this.dyn = d), error: () => {} });
  }

  submitTransfer(): void {
    if (!this.recipientEmail.trim() || !this.ticketId) return;
    this.submitting = true; this.error = '';
    this.pro.transferTicket(this.ticketId, this.recipientEmail.trim(), this.recipientName.trim()).subscribe({
      next: res => {
        this.submitting = false;
        this.result = res;
        this.refreshDyn();
      },
      error: err => {
        this.submitting = false;
        this.error = err.error?.detail || err.error?.message || 'Transfert impossible (vérifiez le statut et la propriété du billet).';
      }
    });
  }
}
