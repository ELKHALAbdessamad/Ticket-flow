import { downloadCsv } from '../../../services/download-csv';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService, AuditLog } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-audit.component.html',
  styleUrls: ['./admin-audit.component.scss']
})
export class AdminAuditComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  
  logs: AuditLog[] = [];
  loading = false;
  error = '';

  // Filters
  searchQuery = '';
  actionFilter = 'all';
  resourceFilter = 'all';
  statusFilter = 'all';

  currentPage = 1;
  pageSize = 20;
  totalLogs = 0;
  totalPages = 0;

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.loading = true;
    this.error = '';
    
    this.adminService.getAuditLogs(
      this.currentPage - 1,
      this.pageSize,
      this.actionFilter !== 'all' ? this.actionFilter : undefined,
      this.resourceFilter !== 'all' ? this.resourceFilter : undefined,
      this.statusFilter !== 'all' ? this.statusFilter : undefined,
      this.searchQuery || undefined
    ).subscribe({
      next: (response: any) => {
        this.logs = response.content || [];
        this.totalLogs = response.totalElements || 0;
        this.totalPages = response.totalPages || 0;
        this.loading = false;
      },
      error: (err: any) => {
        this.error = 'Erreur lors du chargement des journaux d\'audit';
        this.loading = false;
        console.error('Audit logs error:', err);
      }
    });
  }

  exportPage(): void {
    if (!this.logs.length) return;
    downloadCsv('audit-page-' + this.currentPage + '.csv', [
      ['Date', 'Auteur', 'Action', 'Ressource', 'Identifiant', 'Nom', 'Statut'],
      ...this.logs.map(log => [
        log.timestamp, log.actor, log.action, log.resource, log.resourceId, log.resourceName, log.status
      ])
    ]);
  }

  applyFilters() {
    this.currentPage = 1;
    this.loadLogs();
  }

  onFilterChange() {
    this.applyFilters();
  }

  onSearch() {
    this.applyFilters();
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

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString('fr-FR');
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadLogs();
      window.scrollTo(0, 0);
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadLogs();
      window.scrollTo(0, 0);
    }
  }
}
