import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';

interface ServiceStatus {
  name: string;
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  lastCheck: string;
  details?: string;
}

@Component({
  selector: 'app-admin-supervision',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-supervision.component.html',
  styleUrls: ['./admin-supervision.component.scss']
})
export class AdminSupervisionComponent implements OnInit {
  private readonly http = inject(HttpClient);

  services: ServiceStatus[] = [];
  loading = false;
  lastRefresh = new Date();

  ngOnInit() {
    this.checkAllServices();
  }

  checkAllServices() {
    this.loading = true;
    this.services = [
      { name: 'Event Service', status: 'UNKNOWN', lastCheck: new Date().toISOString() },
      { name: 'Customer Service', status: 'UNKNOWN', lastCheck: new Date().toISOString() },
      { name: 'Booking Service', status: 'UNKNOWN', lastCheck: new Date().toISOString() },
      { name: 'Payment Service', status: 'UNKNOWN', lastCheck: new Date().toISOString() },
      { name: 'Gateway API', status: 'UNKNOWN', lastCheck: new Date().toISOString() },
    ];

    // Vérifier chaque service via son /actuator/health endpoint
    this.services.forEach(svc => this.checkService(svc));
  }

  private checkService(service: ServiceStatus) {
    // Construire l'URL selon le service
    let healthUrl = '';
    switch (service.name) {
      case 'Event Service':
        healthUrl = '/api/v1/events/health'; // Ou /actuator/health si accessible
        break;
      case 'Customer Service':
        healthUrl = '/api/v1/customers/health';
        break;
      case 'Booking Service':
        healthUrl = '/api/v1/bookings/health';
        break;
      default:
        service.status = 'UNKNOWN';
        return;
    }

    this.http.get<any>(healthUrl).subscribe({
      next: (health) => {
        service.status = health.status === 'UP' ? 'UP' : 'DOWN';
        service.lastCheck = new Date().toISOString();
        service.details = health.message || '';
      },
      error: () => {
        service.status = 'DOWN';
        service.lastCheck = new Date().toISOString();
      }
    });
  }

  refresh() {
    this.lastRefresh = new Date();
    this.checkAllServices();
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'UP':
        return 'status-up';
      case 'DOWN':
        return 'status-down';
      default:
        return 'status-unknown';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'UP':
        return '✅ En ligne';
      case 'DOWN':
        return '❌ Hors ligne';
      default:
        return '❓ Inconnu';
    }
  }
}
