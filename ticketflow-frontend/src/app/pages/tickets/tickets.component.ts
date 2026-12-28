import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, exhaustMap, firstValueFrom, of, take, takeWhile, timeout, timer } from 'rxjs';
import { EventService } from '../../services/event.service';
import { TicketService } from '../../services/ticket.service';
import { Ticket, TicketGroup } from '../../models/ticket.model';
import { downloadGroupTicketPdf, downloadTicketPdf } from './ticket-pdf';
import { downloadCalendarIcs } from '../../services/calendar.util';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './tickets.component.html',
  styleUrl: './tickets.component.scss'
})
export class TicketsComponent implements OnInit {
  private readonly events = inject(EventService);
  private readonly ticketService = inject(TicketService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reservationId = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('reservation'));
  tickets: Ticket[] = [];
  groups: TicketGroup[] = [];
  openTickets = new Set<number>();
  openGroups = new Set<number>();
  downloading?: string;
  downloadError?: { id: string; message: string };
  waitingForTicket = false;
  loading = true;
  error = '';

  ngOnInit(): void {
    this.loadTickets(true);
  }

  loadTickets(waitForIssue = false): void {
    this.loading = true;
    this.error = '';
    const newReservation = this.reservationId > 0;
    const requests = waitForIssue && newReservation ? 8 : 1;
    timer(0, 2000).pipe(
      take(requests),
      exhaustMap(() => this.ticketService.getMyTickets()),
      takeWhile(tickets => newReservation && !tickets.some(ticket => ticket.bookingId === this.reservationId), true),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: tickets => {
        const matching = tickets.filter(ticket => ticket.bookingId === this.reservationId);
        this.waitingForTicket = newReservation && !matching.length;
        this.tickets = [...matching, ...tickets.filter(ticket => ticket.bookingId !== this.reservationId)];
        for (const ticket of matching) {
          this.openTickets.add(ticket.id);
        }
        if (tickets.length === 1 && !this.openTickets.size) {
          this.openTickets.add(tickets[0].id);
        }
        if (tickets.length >= 2) {
          this.loadGroups();
        } else {
          this.groups = [];
        }
      },
      complete: () => { this.loading = false; },
      error: (response) => {
        this.error = response.status === 401 ? 'Votre session a expiré. Reconnectez-vous.'
          : response.status === 403 ? 'Le service de billetterie refuse l’accès à ce compte.'
          : response.status ? 'Impossible de charger vos billets (HTTP ' + response.status + ').'
          : 'Impossible de joindre le service de billetterie.';
        this.loading = false;
      }
    });
  }

  toggleTicket(id: number): void {
    if (this.openTickets.has(id)) {
      this.openTickets.delete(id);
    } else {
      this.openTickets.add(id);
    }
  }

  toggleGroup(id: number): void {
    if (this.openGroups.has(id)) {
      this.openGroups.delete(id);
    } else {
      this.openGroups.add(id);
    }
  }

  private loadGroups(): void {
    this.ticketService.getMyTicketGroups().pipe(
      catchError(() => of([] as TicketGroup[])),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(groups => {
      this.groups = groups;
      if (this.reservationId > 0) {
        groups.filter(g => g.bookingId === this.reservationId).forEach(g => this.openGroups.add(g.id));
      }
    });
  }

  private async resolveEventMeta(eventId: number, fallbackTicketId?: number): Promise<{ date: string; venue: string } | undefined> {
    const publicEvent = await firstValueFrom(this.events.getEvent(eventId).pipe(
      timeout(3000),
      catchError(() => of(null))
    ));
    if (publicEvent) {
      return {
        date: this.formatDate(publicEvent.startDateTime),
        venue: publicEvent.venue ? [publicEvent.venue.name, publicEvent.venue.city].filter(Boolean).join(', ') : ''
      };
    }
    if (fallbackTicketId !== undefined) {
      const info = await firstValueFrom(this.ticketService.getTicketEventInfo(fallbackTicketId).pipe(
        timeout(3000),
        catchError(() => of(null))
      ));
      if (info) {
        return {
          date: this.formatDate(info.startDateTime),
          venue: info.venue || ''
        };
      }
    }
    return undefined;
  }

  async download(ticket: Ticket): Promise<void> {
    const key = `ticket-${ticket.id}`;
    if (this.downloading || ticket.status !== 'ISSUED') return;
    this.downloading = key;
    this.downloadError = undefined;
    try {
      const meta = await this.resolveEventMeta(ticket.eventId, ticket.id);
      await downloadTicketPdf(ticket, this.formatDate(ticket.issuedAt), meta);
    } catch {
      this.downloadError = { id: key, message: 'Impossible de générer le PDF de ce billet.' };
    } finally {
      this.downloading = undefined;
    }
  }

  async downloadGroup(group: TicketGroup): Promise<void> {
    const key = `group-${group.id}`;
    if (this.downloading || !group.qrCodeData || group.remainingPlaces <= 0) return;
    this.downloading = key;
    this.downloadError = undefined;
    try {
      const matchingTicket = this.tickets.find(t => t.bookingId === group.bookingId && t.eventId === group.eventId);
      const meta = await this.resolveEventMeta(group.eventId, matchingTicket?.id);
      await downloadGroupTicketPdf(group, meta);
    } catch {
      this.downloadError = { id: key, message: 'Impossible de générer le PDF de groupe.' };
    } finally {
      this.downloading = undefined;
    }
  }

  async addToCalendar(ticket: Ticket): Promise<void> {
    const publicEvent = await firstValueFrom(this.events.getEvent(ticket.eventId).pipe(
      timeout(3000),
      catchError(() => of(null))
    ));
    if (publicEvent) {
      downloadCalendarIcs({
        uid: `ticket-${ticket.ticketCode}`,
        title: publicEvent.title,
        description: `Billet TicketFlow ${ticket.ticketCode} (${ticket.ticketTierName || 'Entrée'})`,
        location: publicEvent.venue ? [publicEvent.venue.name, publicEvent.venue.address, publicEvent.venue.city].filter(Boolean).join(', ') : undefined,
        startDateTime: publicEvent.startDateTime,
        endDateTime: publicEvent.endDateTime
      });
      return;
    }
    const info = await firstValueFrom(this.ticketService.getTicketEventInfo(ticket.id).pipe(
      timeout(3000),
      catchError(() => of(null))
    ));
    if (info?.startDateTime) {
      downloadCalendarIcs({
        uid: `ticket-${ticket.ticketCode}`,
        title: ticket.eventTitle || `Événement #${ticket.eventId}`,
        description: `Billet TicketFlow ${ticket.ticketCode} (${ticket.ticketTierName || 'Entrée'})`,
        location: info.venue || undefined,
        startDateTime: info.startDateTime
      });
    }
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'ISSUED': 'Actif',
      'VALIDATED': 'Utilisé',
      'CANCELLED': 'Annulé'
    };
    return labels[status] || status;
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'ISSUED': 'status-active',
      'VALIDATED': 'status-used',
      'CANCELLED': 'status-cancelled'
    };
    return classes[status] || '';
  }

  formatDate(dateString?: string): string {
    if (!dateString) return 'Date non disponible';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
