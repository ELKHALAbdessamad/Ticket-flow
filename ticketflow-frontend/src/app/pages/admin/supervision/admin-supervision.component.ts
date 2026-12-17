import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminService, ServiceHealth } from '../../../services/admin.service';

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
  private readonly adminService = inject(AdminService);

  services: ServiceStatus[] = [];
  loading = false;
  lastRefresh = new Date();
  error = '';

  ngOnInit() {
    this.checkAllServices();
  }

  checkAllServices() {
    this.loading = true;
    this.error = '';
    
    this.adminService.checkHealth().subscribe({
      next: (response: any) => {
        this.services = response.services.map((svc: any) => ({
          name: svc.name,
          status: svc.status,
          lastCheck: svc.lastCheck,
          details: svc.details
        }));
        this.loading = false;
      },
      error: (err: any) => {
        this.error = 'Erreur lors de la vérification des services';
        this.loading = false;
        console.error('Health check error:', err);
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

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString('fr-FR');
  }
}
