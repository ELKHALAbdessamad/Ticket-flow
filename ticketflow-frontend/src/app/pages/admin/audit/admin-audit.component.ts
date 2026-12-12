import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface AuditLog {
  id: number;
  timestamp: string;
  action: string; // CREATE, UPDATE, DELETE, ACTIVATE, DEACTIVATE
  resource: string; // USER, EVENT, CATEGORY, VENUE
  resourceId: number;
  resourceName: string;
  actor: string; // User email/name
  status: 'SUCCESS' | 'FAILURE';
  details?: string;
}

@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-audit.component.html',
  styleUrls: ['./admin-audit.component.scss']
})
export class AdminAuditComponent implements OnInit {
  logs: AuditLog[] = [];
  filteredLogs: AuditLog[] = [];
  loading = false;

  // Filters
  searchQuery = '';
  actionFilter = 'all';
  resourceFilter = 'all';
  statusFilter = 'all';

  currentPage = 1;
  pageSize = 20;
  totalLogs = 0;

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.loading = true;
    // TODO: Implement real API call to /api/v1/admin/audit-logs
    // For now: mock data to demonstrate functionality
    setTimeout(() => {
      this.logs = this.getMockLogs();
      this.totalLogs = this.logs.length;
      this.applyFilters();
      this.loading = false;
    }, 500);
  }

  private getMockLogs(): AuditLog[] {
    return [
      {
        id: 1,
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        action: 'DEACTIVATE',
        resource: 'USER',
        resourceId: 7,
        resourceName: 'David Brown',
        actor: 'admin@ticketflow.com',
        status: 'SUCCESS'
      },
      {
        id: 2,
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        action: 'CREATE',
        resource: 'CATEGORY',
        resourceId: 5,
        resourceName: 'Jazz',
        actor: 'admin@ticketflow.com',
        status: 'SUCCESS'
      },
      {
        id: 3,
        timestamp: new Date(Date.now() - 10800000).toISOString(),
        action: 'UPDATE',
        resource: 'EVENT',
        resourceId: 12,
        resourceName: 'Jazz Festival 2026',
        actor: 'organizer1@ticketflow.com',
        status: 'SUCCESS'
      },
      {
        id: 4,
        timestamp: new Date(Date.now() - 14400000).toISOString(),
        action: 'DELETE',
        resource: 'VENUE',
        resourceId: 2,
        resourceName: 'Old Venue',
        actor: 'admin@ticketflow.com',
        status: 'SUCCESS'
      },
      {
        id: 5,
        timestamp: new Date(Date.now() - 18000000).toISOString(),
        action: 'ACTIVATE',
        resource: 'USER',
        resourceId: 6,
        resourceName: 'Carol Davis',
        actor: 'admin@ticketflow.com',
        status: 'SUCCESS'
      }
    ];
  }

  applyFilters() {
    this.filteredLogs = this.logs.filter(log => {
      if (this.actionFilter !== 'all' && log.action !== this.actionFilter) return false;
      if (this.resourceFilter !== 'all' && log.resource !== this.resourceFilter) return false;
      if (this.statusFilter !== 'all' && log.status !== this.statusFilter) return false;

      if (this.searchQuery.trim()) {
        const q = this.searchQuery.toLowerCase();
        return (
          log.actor.toLowerCase().includes(q) ||
          log.resourceName.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }

  onFilterChange() {
    this.currentPage = 1;
    this.applyFilters();
  }

  getPaginatedLogs() {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    return this.filteredLogs.slice(start, end);
  }

  getTotalPages() {
    return Math.ceil(this.filteredLogs.length / this.pageSize);
  }

  getActionLabel(action: string): string {
    const labels: { [key: string]: string } = {
      'CREATE': 'Création',
      'UPDATE': 'Modification',
      'DELETE': 'Suppression',
      'ACTIVATE': 'Activation',
      'DEACTIVATE': 'Désactivation'
    };
    return labels[action] || action;
  }

  getActionClass(action: string): string {
    const classes: { [key: string]: string } = {
      'CREATE': 'action-create',
      'UPDATE': 'action-update',
      'DELETE': 'action-delete',
      'ACTIVATE': 'action-activate',
      'DEACTIVATE': 'action-deactivate'
    };
    return classes[action] || '';
  }

  getStatusClass(status: string): string {
    return status === 'SUCCESS' ? 'status-success' : 'status-failure';
  }

  nextPage() {
    if (this.currentPage < this.getTotalPages()) {
      this.currentPage++;
      window.scrollTo(0, 0);
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      window.scrollTo(0, 0);
    }
  }
}
