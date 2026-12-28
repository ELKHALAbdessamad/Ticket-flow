import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-admin-events',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-events.component.html',
  styleUrls: ['./admin-events.component.scss']
})
export class AdminEventsComponent implements OnInit {
  private readonly eventService = inject(EventService);

  events: any[] = [];
  selectedEvent: any | null = null;
  loading = false;
  error: string | null = null;

  currentPage = 0;
  pageSize = 20;
  totalElements = 0;

  searchKeyword = '';
  selectedStatus = '';

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(page = 0): void {
    this.loading = true;
    this.error = null;
    this.eventService.getAdminAllEvents(page, this.pageSize).subscribe({
      next: res => {
        this.events = res.content || [];
        this.totalElements = res.totalElements || 0;
        this.currentPage = res.page || 0;
        this.loading = false;
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements.';
        this.loading = false;
      }
    });
  }

  get filteredEvents(): any[] {
    return this.events.filter(e => {
      if (this.searchKeyword && !e.title?.toLowerCase().includes(this.searchKeyword.toLowerCase())) {
        return false;
      }
      if (this.selectedStatus && e.status !== this.selectedStatus) {
        return false;
      }
      return true;
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'PUBLISHED': return 'status-published';
      case 'DRAFT': return 'status-draft';
      case 'CLOSED': return 'status-closed';
      case 'CANCELLED': return 'status-cancelled';
      default: return 'status-unknown';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'PUBLISHED': return 'Publié';
      case 'DRAFT': return 'Brouillon';
      case 'CLOSED': return 'Clôturé';
      case 'CANCELLED': return 'Annulé';
      default: return status;
    }
  }

  viewEvent(event: any): void {
    this.selectedEvent = event;
  }

  closeModal(): void {
    this.selectedEvent = null;
  }

  getTierCapacity(event: any): number {
    return (event?.ticketTiers ?? []).reduce((sum: number, t: any) => sum + (t.quantity || 0), 0);
  }

  nextPage(): void {
    if (this.hasNextPage) this.loadEvents(this.currentPage + 1);
  }

  previousPage(): void {
    if (this.hasPreviousPage) this.loadEvents(this.currentPage - 1);
  }

  get hasNextPage(): boolean {
    return this.currentPage < Math.ceil(this.totalElements / this.pageSize) - 1;
  }

  get hasPreviousPage(): boolean {
    return this.currentPage > 0;
  }
}
