import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-organizer-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './organizer-dashboard.component.html',
  styleUrls: ['./organizer-dashboard.component.scss']
})
export class OrganizerDashboardComponent implements OnInit {
  private readonly eventService = inject(EventService);

  loading = false;
  error: string | null = null;
  myEvents: any[] = [];
  totalEvents = 0;

  ngOnInit() {
    this.loadDashboard();
  }

  loadDashboard() {
    this.error = null;
    this.loading = true;
    this.eventService.getMyEvents(0, 100).subscribe({
      next: (page) => {
        this.myEvents = page.content || [];
        this.totalEvents = page.totalElements || 0;

        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de récupérer les événements de ton compte.';
        this.loading = false;
      }
    });
  }

  refresh() {
    this.loadDashboard();
  }
}
