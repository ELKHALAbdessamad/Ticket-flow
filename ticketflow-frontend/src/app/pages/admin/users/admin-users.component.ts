import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { EventService } from '../../../services/event.service';

interface User {
  id: number;
  email: string;
  name: string;
  status: 'active' | 'inactive' | 'suspended';
  roles: string[];
  createdAt?: string;
  lastLogin?: string;
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.scss']
})
export class AdminUsersComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly fb = inject(FormBuilder);

  users: User[] = [];
  filteredUsers: User[] = [];
  loading = false;
  error: string | null = null;
  successMessage: string | null = null;

  // Filter state
  searchQuery = '';
  statusFilter = 'all'; // all, active, inactive, suspended
  roleFilter = 'all'; // all, ADMIN, ORGANIZER, USER

  // Modal state
  showForm = false;
  editingId: number | null = null;
  submitting = false;
  formData!: FormGroup;

  // Pagination
  currentPage = 1;
  pageSize = 10;
  totalUsers = 0;

  ngOnInit() {
    this.initializeForm();
    this.loadUsers();
  }

  initializeForm() {
    this.formData = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      status: ['active', Validators.required],
      roles: [[], Validators.required]
    });
  }

  loadUsers() {
    this.loading = true;
    this.error = null;
    
    // TODO: Replace with actual API call to CustomerService or admin endpoint
    // this.eventService.getAdminUsers(this.currentPage - 1, this.pageSize).subscribe({...})
    
    // For now, using mock data
    setTimeout(() => {
      this.users = this.getMockUsers();
      this.totalUsers = this.users.length;
      this.applyFilters();
      this.loading = false;
    }, 500);
  }

  private getMockUsers(): User[] {
    return [
      {
        id: 1,
        email: 'admin@ticketflow.com',
        name: 'Admin System',
        status: 'active',
        roles: ['ADMIN'],
        createdAt: '2026-01-15',
        lastLogin: '2026-12-11'
      },
      {
        id: 2,
        email: 'organizer1@ticketflow.com',
        name: 'Mohamed Amine',
        status: 'active',
        roles: ['ORGANIZER'],
        createdAt: '2026-02-10',
        lastLogin: '2026-12-11'
      },
      {
        id: 3,
        email: 'organizer2@ticketflow.com',
        name: 'Sarah Johnson',
        status: 'active',
        roles: ['ORGANIZER'],
        createdAt: '2026-03-05',
        lastLogin: '2026-12-10'
      },
      {
        id: 4,
        email: 'user1@ticketflow.com',
        name: 'Alice Smith',
        status: 'active',
        roles: ['USER'],
        createdAt: '2026-04-20',
        lastLogin: '2026-12-11'
      },
      {
        id: 5,
        email: 'user2@ticketflow.com',
        name: 'Bob Wilson',
        status: 'active',
        roles: ['USER'],
        createdAt: '2026-05-12',
        lastLogin: '2026-12-08'
      },
      {
        id: 6,
        email: 'user3@ticketflow.com',
        name: 'Carol Davis',
        status: 'inactive',
        roles: ['USER'],
        createdAt: '2026-06-18',
        lastLogin: '2026-11-01'
      },
      {
        id: 7,
        email: 'suspicious@ticketflow.com',
        name: 'David Brown',
        status: 'suspended',
        roles: ['USER'],
        createdAt: '2026-07-22',
        lastLogin: '2026-10-15'
      },
      {
        id: 8,
        email: 'organizer3@ticketflow.com',
        name: 'Emma Wilson',
        status: 'active',
        roles: ['ORGANIZER'],
        createdAt: '2026-08-09',
        lastLogin: '2026-12-09'
      },
      {
        id: 9,
        email: 'user4@ticketflow.com',
        name: 'Frank Miller',
        status: 'active',
        roles: ['USER'],
        createdAt: '2026-09-30',
        lastLogin: '2026-12-10'
      },
      {
        id: 10,
        email: 'user5@ticketflow.com',
        name: 'Grace Lee',
        status: 'inactive',
        roles: ['USER'],
        createdAt: '2026-10-14',
        lastLogin: '2026-11-25'
      }
    ];
  }

  applyFilters() {
    this.filteredUsers = this.users.filter(user => {
      // Status filter
      if (this.statusFilter !== 'all' && user.status !== this.statusFilter) {
        return false;
      }

      // Role filter
      if (this.roleFilter !== 'all' && !user.roles.includes(this.roleFilter)) {
        return false;
      }

      // Search query
      if (this.searchQuery.trim()) {
        const query = this.searchQuery.toLowerCase();
        return (
          user.email.toLowerCase().includes(query) ||
          user.name.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }

  onSearchChange() {
    this.currentPage = 1;
    this.applyFilters();
  }

  onFilterChange() {
    this.currentPage = 1;
    this.applyFilters();
  }

  getPaginatedUsers() {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    return this.filteredUsers.slice(start, end);
  }

  getTotalPages() {
    return Math.ceil(this.filteredUsers.length / this.pageSize);
  }

  getRoleClass(role: string): string {
    switch (role) {
      case 'ADMIN':
        return 'badge-admin';
      case 'ORGANIZER':
        return 'badge-organizer';
      case 'USER':
        return 'badge-user';
      default:
        return '';
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'active':
        return 'badge-active';
      case 'inactive':
        return 'badge-inactive';
      case 'suspended':
        return 'badge-suspended';
      default:
        return '';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'active':
        return 'Actif';
      case 'inactive':
        return 'Inactif';
      case 'suspended':
        return 'Suspendu';
      default:
        return status;
    }
  }

  openForm(user?: User) {
    if (user) {
      this.editingId = user.id;
      this.formData.patchValue({
        email: user.email,
        name: user.name,
        status: user.status,
        roles: user.roles
      });
    } else {
      this.editingId = null;
      this.formData.reset({ roles: [], status: 'active' });
    }
    this.showForm = true;
    this.error = null;
    this.successMessage = null;
  }

  closeForm() {
    this.showForm = false;
    this.editingId = null;
    this.formData.reset();
    this.error = null;
  }

  onSubmit() {
    if (!this.formData.valid) return;

    this.submitting = true;
    this.error = null;
    const payload = this.formData.value;

    // TODO: Implement actual API calls
    // For now, just close the form after a delay
    setTimeout(() => {
      if (this.editingId) {
        this.successMessage = 'Utilisateur mis à jour avec succès';
      } else {
        this.successMessage = 'Utilisateur créé avec succès';
      }
      this.submitting = false;
      this.closeForm();
      this.loadUsers();
    }, 800);
  }

  deactivateUser(user: User) {
    if (confirm(`Êtes-vous sûr de vouloir désactiver ${user.name}?`)) {
      // TODO: Implement deactivation API call
      this.successMessage = `${user.name} a été désactivé`;
      this.loadUsers();
    }
  }

  suspendUser(user: User) {
    if (confirm(`Êtes-vous sûr de vouloir suspendre ${user.name}?`)) {
      // TODO: Implement suspension API call
      this.successMessage = `${user.name} a été suspendu`;
      this.loadUsers();
    }
  }

  reactivateUser(user: User) {
    if (confirm(`Êtes-vous sûr de vouloir réactiver ${user.name}?`)) {
      // TODO: Implement reactivation API call
      this.successMessage = `${user.name} a été réactivé`;
      this.loadUsers();
    }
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
