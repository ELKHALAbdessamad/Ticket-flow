import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTabsModule } from '@angular/material/tabs';
import { EventService } from '../../../services/event.service';

interface DashboardStats {
  totalEvents: number;
  draftEvents: number;
  publishedEvents: number;
  totalReservations: number;
  totalRevenue: number;
  recentActivities: Activity[];
}

interface Activity {
  id: string;
  type: 'EVENT_CREATED' | 'EVENT_PUBLISHED' | 'BOOKING_RECEIVED' | 'PAYMENT_RECEIVED';
  title: string;
  description: string;
  timestamp: Date;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-organizer-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatBadgeModule,
    MatTabsModule
  ],
  templateUrl: './organizer-dashboard.component.html',
  styleUrls: ['./organizer-dashboard.component.scss']
})
export class OrganizerDashboardComponent implements OnInit {
  stats: DashboardStats = {
    totalEvents: 0,
    draftEvents: 0,
    publishedEvents: 0,
    totalReservations: 0,
    totalRevenue: 0,
    recentActivities: []
  };

  isLoading = false;

  constructor(private eventService: EventService) {}

  ngOnInit(): void {
    this.loadDashboardStats();
  }

  loadDashboardStats(): void {
    this.isLoading = true;
    this.eventService.getOrganizerDashboardStats().subscribe({
      next: (data) => {
        this.stats = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading dashboard stats', err);
        this.isLoading = false;
      }
    });
  }

  getActivityIcon(activity: Activity): string {
    const iconMap: { [key: string]: string } = {
      'EVENT_CREATED': 'add_circle',
      'EVENT_PUBLISHED': 'publish',
      'BOOKING_RECEIVED': 'shopping_cart',
      'PAYMENT_RECEIVED': 'attach_money'
    };
    return iconMap[activity.type] || 'info';
  }

  refreshStats(): void {
    this.loadDashboardStats();
  }
}
