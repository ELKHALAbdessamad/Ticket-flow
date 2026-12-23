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
  loading = false;
  error: string | null = null;

  currentPage = 0;
  pageSize = 20;
  totalElements = 0;

  searchKeyword = '';
  selectedStatus = '';

  ngOnInit() {
    this.loadEvents();
  }

  loadEvents(page = 0) {
    this.loading = true;
    this.error = null;

    // Use admin endpoint to get all events (all statuses)
    this.eventService.getAdminAllEvents(page, this.pageSize).subscribe({
      next: (page) => {
        this.events = page.content || [];
        this.totalElements = page.totalElements || 0;
        this.currentPage = page.page || 0;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
        console.error(err);
      }
    });
  }

  filterEvents() {
    let filtered = this.events;

    if (this.searchKeyword) {
      filtered = filtered.filter(e =>
        e.title?.toLowerCase().includes(this.searchKeyword.toLowerCase())
      );
    }

    if (this.selectedStatus) {
      filtered = filtered.filter(e => e.status === this.selectedStatus);
    }

    return filtered;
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
      case 'CLOSED': return 'Fermé';
      case 'CANCELLED': return 'Annulé';
      default: return status;
    }
  }

  viewEvent(id: number) {
    alert(`Consultation événement #${id}: À implémenter`);
  }

  editEvent(id: number) {
    alert(`Édition événement #${id}: À implémenter`);
  }

  nextPage() {
    if (this.currentPage < Math.ceil(this.totalElements / this.pageSize) - 1) {
      this.loadEvents(this.currentPage + 1);
    }
  }

  previousPage() {
    if (this.currentPage > 0) {
      this.loadEvents(this.currentPage - 1);
    }
  }

  get hasNextPage(): boolean {
    return this.currentPage < Math.ceil(this.totalElements / this.pageSize) - 1;
  }

  get hasPreviousPage(): boolean {
    return this.currentPage > 0;
  }

  get filteredEvents(): any[] {
    return this.filterEvents();
  }
}
