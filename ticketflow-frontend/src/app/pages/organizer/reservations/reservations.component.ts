import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { BookingService } from '../../../services/booking.service';

@Component({
  selector: 'app-organizer-reservations',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './reservations.component.html',
  styleUrls: ['./reservations.component.scss']
})
export class ReservationsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly bookingService = inject(BookingService);
  private readonly fb = inject(FormBuilder);

  reservations: any[] = [];
  events: any[] = [];
  loading = false;
  error: string | null = null;

  currentPage = 0;
  pageSize = 20;
  totalElements = 0;

  selectedEventId: number | null = null;
  selectedStatus: string | null = null;

  ngOnInit() {
    this.loadEvents();
    this.loadReservations();
  }

  loadEvents() {
    this.eventService.getMyEvents(0, 100).subscribe({
      next: (page) => {
        this.events = page.content || [];
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
      }
    });
  }

  loadReservations(page = 0) {
    this.loading = true;
    this.error = null;

    // Fetch my events first
    this.eventService.getMyEvents(0, 100).subscribe({
      next: (eventsPage) => {
        const myEventIds = (eventsPage.content || []).map((e: any) => e.id);
        
        // Load all bookings (would ideally filter by organizer's events)
        this.bookingService.listBookings(page, this.pageSize).subscribe({
          next: (page) => {
            // Filter bookings to only those belonging to my events
            this.reservations = (page.content || []).filter((booking: any) =>
              myEventIds.includes(booking.eventId)
            );
            this.totalElements = this.reservations.length;
            this.currentPage = page.number || 0;
            this.loading = false;
          },
          error: () => {
            this.error = 'Erreur lors du chargement des réservations';
            this.loading = false;
          }
        });
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
      }
    });
  }

  filterReservations() {
    // Apply filters locally (would ideally be done on backend)
    let filtered = this.reservations;

    if (this.selectedEventId) {
      filtered = filtered.filter(r => r.eventId === this.selectedEventId);
    }

    if (this.selectedStatus) {
      filtered = filtered.filter(r => r.status === this.selectedStatus);
    }

    return filtered;
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'CONFIRMED':
        return 'status-confirmed';
      case 'PENDING':
        return 'status-pending';
      case 'CANCELLED':
        return 'status-cancelled';
      default:
        return 'status-unknown';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'CONFIRMED':
        return 'Confirmée';
      case 'PENDING':
        return 'En attente';
      case 'CANCELLED':
        return 'Annulée';
      default:
        return status;
    }
  }

  getTotalAmount(reservation: any): number {
    // Calculate total from booking lines
    if (reservation.lines && Array.isArray(reservation.lines)) {
      return reservation.lines.reduce((sum: number, line: any) => {
        return sum + (line.quantity * line.unitPrice);
      }, 0);
    }
    return 0;
  }

  nextPage() {
    if (this.currentPage < Math.ceil(this.totalElements / this.pageSize) - 1) {
      this.loadReservations(this.currentPage + 1);
    }
  }

  previousPage() {
    if (this.currentPage > 0) {
      this.loadReservations(this.currentPage - 1);
    }
  }

  get hasNextPage(): boolean {
    return this.currentPage < Math.ceil(this.totalElements / this.pageSize) - 1;
  }

  get hasPreviousPage(): boolean {
    return this.currentPage > 0;
  }

  get filteredReservations(): any[] {
    return this.filterReservations();
  }
}
