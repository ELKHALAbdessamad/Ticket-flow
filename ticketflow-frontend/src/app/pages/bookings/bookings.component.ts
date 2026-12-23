import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BookingService } from '../../services/booking.service';
import { Booking } from '../../models/booking.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss'
})
export class BookingsComponent implements OnInit {
  private readonly bookingService = inject(BookingService);
  bookings: Booking[] = [];
  loading = true;
  error = '';

  ngOnInit(): void {
    this.bookingService.getMyBookings().subscribe({
      next: bookings => {
        this.bookings = bookings.sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger vos réservations.';
        this.loading = false;
      }
    });
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'PENDING': 'En attente',
      'CONFIRMED': 'Confirmée',
      'CANCELLED': 'Annulée'
    };
    return labels[status] || status;
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'PENDING': 'status-pending',
      'CONFIRMED': 'status-confirmed',
      'CANCELLED': 'status-cancelled'
    };
    return classes[status] || '';
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatPrice(price: number): string {
    return `${price.toFixed(2)} €`;
  }

  cancelBooking(booking: Booking): void {
    if (!confirm(`Annuler la réservation ${booking.bookingReference} ?`)) return;
    this.bookingService.cancelBooking(booking.id).subscribe({
      next: () => {
        this.bookings = this.bookings.map(b => b.id === booking.id ? { ...b, status: 'CANCELLED' } : b);
      },
      error: () => {
        this.error = 'Erreur lors de l\'annulation de la réservation.';
      }
    });
  }

  canCancel(booking: Booking): boolean {
    return booking.status !== 'CANCELLED';
  }
}
