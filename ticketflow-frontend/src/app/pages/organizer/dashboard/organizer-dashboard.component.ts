import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EventService } from '../../../services/event.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './organizer-dashboard.component.html',
  styleUrl: './organizer-dashboard.component.scss'
})
export class OrganizerDashboardComponent implements OnInit {
  private eventService = inject(EventService);
  
  stats = {
    totalEvents: 0,
    publishedEvents: 0,
    draftEvents: 0
  };
  
  loading = true;
  error = '';

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats(): void {
    this.eventService.searchEvents({ page: 0, size: 1000 }).subscribe({
      next: (response) => {
        this.stats.totalEvents = response.totalElements;
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger les statistiques.';
        this.loading = false;
      }
    });
  }
}
