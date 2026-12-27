import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { AdminUsersService } from '../../../services/admin-users.service';

interface KPICard {
  label: string;
  value: string | number;
  color: 'prune' | 'magenta' | 'success' | 'warning';
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly usersService = inject(AdminUsersService);

  loading = false;
  error: string | null = null;

  // Global KPI data
  totalUsers: number | string = 0;
  totalEvents: number = 0;
  publishedEvents: number = 0;
  draftEvents: number = 0;

  kpiCards: KPICard[] = [];

  ngOnInit() {
    this.loadDashboard();
  }

  loadDashboard() {
    this.loading = true;
    this.error = null;


    // Charger les événements (toutes les pages)
    this.eventService.getAllAdminEventsForDashboard().subscribe({
      next: (events) => {
        const eventList = events || [];
        this.totalEvents = eventList.length;
        this.publishedEvents = eventList.filter(event => event.status === 'PUBLISHED').length;
        this.draftEvents = eventList.filter(event => event.status === 'DRAFT').length;

        // Charger les utilisateurs réels
        this.loadUsersData();
      },
      error: () => {
        this.error = 'Erreur lors du chargement des événements';
        this.loading = false;
      }
    });
  }

  private loadUsersData() {
    this.usersService.getUsers(0, 1).subscribe({
      next: (page) => {
        this.totalUsers = page.totalElements || 0;
        this.buildKPICards();
        this.loading = false;
      },
      error: () => {
        this.totalUsers = 'Indisponible';
        this.buildKPICards();
        this.loading = false;
      }
    });
  }

  private buildKPICards() {
    this.kpiCards = [
      {
        label: 'Comptes utilisateurs',
        value: this.totalUsers,
        color: 'prune'
      },
      {
        label: 'Événements totaux',
        value: this.totalEvents,
        color: 'magenta'
      },
      {
        label: 'Événements publiés',
        value: this.publishedEvents,
        color: 'success'
      },
      {
        label: 'Brouillons',
        value: this.draftEvents,
        color: 'warning'
      }
    ];
  }

  getPublicationRate(): number {
    if (this.totalEvents === 0) return 0;
    return Math.round((this.publishedEvents / this.totalEvents) * 100);
  }

  refresh() {
    this.loadDashboard();
  }
}
