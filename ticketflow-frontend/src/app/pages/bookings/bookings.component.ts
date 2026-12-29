import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BookingService } from '../../services/booking.service';
import { Booking } from '../../models/booking.model';
import { AuthService } from '../../auth/auth.service';
import { downloadBookingReceiptPdf } from './receipt-pdf';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss'
})
export class BookingsComponent implements OnInit {
  private readonly bookingService = inject(BookingService);
  private readonly auth = inject(AuthService);
  bookings: Booking[] = [];
  loading = true;
  cancellingId?: number;
  error = '';
  notice = '';

  ngOnInit(): void {
    this.loadBookings();
  }

  loadBookings(): void {
    this.loading = true;
    this.error = '';
    this.bookingService.getMyBookings().subscribe({
      next: bookings => {
        this.bookings = [...bookings].sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.loading = false;
      },
      error: (response) => {
        this.error = response?.status === 401
          ? 'Votre session a expiré. Reconnectez-vous.'
          : response?.status === 403
            ? 'Accès refusé à vos réservations.'
            : 'Impossible de charger vos réservations.';
        this.loading = false;
      }
    });
  }

  getEventTitle(booking: Booking): string {
    if (!booking.lines?.length) return 'Réservation';
    const titles = Array.from(new Set(booking.lines.map(line => line.eventTitle).filter(Boolean)));
    return titles.length ? titles.join(' · ') : `Événement #${booking.lines[0].eventId}`;
  }

  getTotalQuantity(booking: Booking): number {
    return (booking.lines ?? []).reduce((total, line) => total + (line.quantity || 0), 0);
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'PENDING_PAYMENT': 'En attente de paiement',
      'PENDING': 'En attente de paiement',
      'CONFIRMED': 'Confirmée',
      'CANCELLED': 'Annulée',
      'EXPIRED': 'Expirée',
      'PAYMENT_FAILED': 'Paiement échoué'
    };
    return labels[status] || status;
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'PENDING_PAYMENT': 'status-pending',
      'PENDING': 'status-pending',
      'CONFIRMED': 'status-confirmed',
      'CANCELLED': 'status-cancelled',
      'EXPIRED': 'status-muted',
      'PAYMENT_FAILED': 'status-cancelled'
    };
    return classes[status] || 'status-muted';
  }

  formatDate(dateString?: string): string {
    if (!dateString) return 'Non renseignée';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatAmount(amount: number | undefined, currency = 'EUR'): string {
    const safeAmount = Number.isFinite(amount) ? (amount as number) : 0;
    try {
      return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR' }).format(safeAmount);
    } catch {
      return `${safeAmount.toFixed(2)} ${currency || 'EUR'}`;
    }
  }

  cancelBooking(booking: Booking): void {
    if (this.cancellingId !== undefined || !this.canCancel(booking)) return;
    if (!confirm(`Annuler la réservation ${booking.bookingReference} ?`)) return;
    this.cancellingId = booking.id;
    this.error = '';
    this.notice = '';
    this.bookingService.cancelBooking(booking.id).subscribe({
      next: updated => {
        if (updated?.status === 'CANCELLED') {
          this.bookings = this.bookings.map(b => b.id === booking.id ? { ...b, ...updated } : b);
          this.notice = `La réservation ${booking.bookingReference} a été annulée.`;
        } else {
          this.notice = `Demande d’annulation transmise pour ${booking.bookingReference}. Le statut sera mis à jour après vérification des billets.`;
          this.loadBookings();
        }
        this.cancellingId = undefined;
      },
      error: (response) => {
        this.error = response?.status === 409
          ? 'Cette réservation ne peut plus être annulée.'
          : 'Erreur lors de l’annulation de la réservation.';
        this.cancellingId = undefined;
      }
    });
  }

  downloadReceipt(booking: Booking): void {
    const label = [this.auth.firstName, this.auth.lastName].filter(Boolean).join(' ') || this.auth.email || undefined;
    downloadBookingReceiptPdf(booking, label);
  }

  canCancel(booking: Booking): boolean {
    return booking.status === 'PENDING_PAYMENT' || booking.status === 'CONFIRMED';
  }
}
