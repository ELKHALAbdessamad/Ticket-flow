import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { ProFeaturesService } from '../../../services/pro-features.service';
import { Event } from '../../../models/event.model';

@Component({
  selector: 'app-organizer-announcements',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="pro-page">
      <header>
        <p class="eyebrow">COMMUNICATION PARTICIPANTS</p>
        <h1>Diffusion d’annonces par e-mail</h1>
        <p class="lead">Envoyez un message HTML officiel (via Gmail SMTP) à tous les détenteurs de billets d’un événement : changement d’horaire, porte d’entrée ou consigne.</p>
      </header>

      <form class="card surface" (ngSubmit)="send()">
        <label>Événement concerné</label>
        <select name="ev" [(ngModel)]="selectedEventId" class="input" required>
          @for (ev of events; track ev.id) { <option [ngValue]="ev.id">{{ ev.title }}</option> }
        </select>
        <label>Objet de l’e-mail</label>
        <input name="subj" [(ngModel)]="subject" class="input" placeholder="Ex. Ouverture des portes avancée à 18h30" required />
        <label>Message aux participants</label>
        <textarea name="msg" [(ngModel)]="message" rows="5" class="input" placeholder="Rédigez votre consigne claire..." required></textarea>
        <button type="submit" class="btn-primary" [disabled]="sending">{{ sending ? 'Envoi en cours…' : 'Diffuser aux inscrits' }}</button>
        @if (status) { <p class="ok-msg">{{ status }}</p> }
        @if (error) { <p class="err-msg">{{ error }}</p> }
      </form>

      <section class="card surface">
        <h2>Historique des diffusions ({{ history.length }})</h2>
        <div class="hist-list">
          @for (h of history; track h.id) {
            <article class="hist-item">
              <div class="hist-meta">{{ h.created_at | date:'dd/MM/yyyy HH:mm' }} · {{ h.event_title }} · <strong>{{ h.recipients_count }} destinataire(s)</strong></div>
              <h3>{{ h.subject }}</h3>
              <p>{{ h.message }}</p>
            </article>
          } @empty {
            <p class="muted">Aucune annonce envoyée pour le moment.</p>
          }
        </div>
      </section>
    </section>
  `,
  styles: [`
    .pro-page { display: grid; gap: 1.25rem; }
    .eyebrow { margin: 0; font-size: .72rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .2rem 0 .35rem; font-size: clamp(1.5rem, 3vw, 2.05rem); color: var(--heading-color); }
    h2 { margin: 0 0 .75rem; font-size: 1.1rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); font-size: .93rem; }
    .card { padding: 1.25rem; display: grid; gap: .6rem; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    label { font-size: .82rem; font-weight: 650; }
    .input { width: 100%; padding: .6rem .75rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background: var(--bg-primary); color: var(--text-primary); font: inherit; }
    .btn-primary { justify-self: start; min-height: 42px; padding: 0 1.25rem; border: none; border-radius: var(--radius-sm); background: var(--primary-color); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .hist-list { display: grid; gap: .8rem; }
    .hist-item { padding-bottom: .8rem; border-bottom: 1px solid var(--border-subtle); }
    .hist-item:last-child { border-bottom: 0; padding-bottom: 0; }
    .hist-meta { font-size: .78rem; color: var(--text-secondary); }
    .hist-item h3 { margin: .2rem 0; font-size: .98rem; color: var(--heading-color); }
    .hist-item p { margin: 0; font-size: .88rem; color: var(--text-secondary); }
    .ok-msg { margin: 0; color: var(--success-color); font-weight: 600; font-size: .86rem; }
    .err-msg { margin: 0; color: var(--danger-color); font-weight: 600; font-size: .86rem; }
    .muted { color: var(--text-secondary); margin: 0; }
  `]
})
export class OrganizerAnnouncementsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly pro = inject(ProFeaturesService);
  events: Event[] = [];
  selectedEventId: number | null = null;
  subject = '';
  message = '';
  sending = false;
  status = '';
  error = '';
  history: { id: number; event_id: number; event_title: string; subject: string; message: string; recipients_count: number; created_at: string }[] = [];

  ngOnInit(): void {
    this.eventService.searchEvents({ page: 0, size: 40 }).subscribe({
      next: res => {
        this.events = res.content || [];
        if (this.events.length) this.selectedEventId = this.events[0].id;
      }
    });
    this.loadHistory();
  }

  private loadHistory(): void {
    this.pro.myAnnouncements().subscribe({ next: h => (this.history = h), error: () => {} });
  }

  send(): void {
    const ev = this.events.find(e => e.id === this.selectedEventId);
    if (!ev || !this.subject.trim() || !this.message.trim()) return;
    this.sending = true; this.status = ''; this.error = '';
    this.pro.recordAnnouncement({
      eventId: ev.id,
      eventTitle: ev.title,
      subject: this.subject.trim(),
      message: this.message.trim()
    }).subscribe({
      next: res => {
        if (res.recipients?.length) {
          this.pro.sendBroadcastEmail({
            eventTitle: ev.title,
            subject: this.subject.trim(),
            message: this.message.trim(),
            recipients: res.recipients
          }).subscribe({
            next: mail => {
              this.sending = false;
              this.status = `Annonce enregistrée et transmise à ${mail.sent} / ${mail.total} participant(s) par Gmail !`;
              this.subject = ''; this.message = '';
              this.loadHistory();
            },
            error: () => {
              this.sending = false;
              this.status = `Annonce enregistrée (${res.recipientsCount} destinataire(s)) ; vérifiez le service d’envoi SMTP.`;
              this.loadHistory();
            }
          });
        } else {
          this.sending = false;
          this.status = 'Annonce enregistrée (0 participant inscrit avec billet actif sur cet événement).';
          this.subject = ''; this.message = '';
          this.loadHistory();
        }
      },
      error: () => {
        this.sending = false;
        this.error = 'Impossible d’enregistrer l’annonce.';
      }
    });
  }
}
