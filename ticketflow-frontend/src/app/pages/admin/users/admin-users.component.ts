import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminUsersService, UserDto, PageResponse } from '../../../services/admin-users.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.scss']
})
export class AdminUsersComponent implements OnInit {
  private readonly adminUsersService = inject(AdminUsersService);

  users: UserDto[] = [];
  filteredUsers: UserDto[] = [];
  loading = false;
  error: string | null = null;
  successMessage: string | null = null;

  // Filter state
  searchQuery = '';
  
  // Pagination
  currentPage = 1;
  pageSize = 10;
  totalUsers = 0;
  totalPages = 0;

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.loading = true;
    this.error = null;
    
    this.adminUsersService.getUsers(this.currentPage - 1, this.pageSize).subscribe({
      next: (response: PageResponse<UserDto>) => {
        this.users = response.content || [];
        this.totalUsers = response.totalElements;
        this.totalPages = response.totalPages;
        this.applyFilters();
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des utilisateurs';
        this.loading = false;
        console.error('Error loading users:', err);
      }
    });
  }

  applyFilters() {
    if (!this.searchQuery.trim()) {
      this.filteredUsers = this.users;
      return;
    }

    const query = this.searchQuery.toLowerCase();
    this.filteredUsers = this.users.filter(user =>
      user.email.toLowerCase().includes(query) ||
      (user.firstName + ' ' + user.lastName).toLowerCase().includes(query)
    );
  }

  onSearchChange() {
    this.currentPage = 1;
    this.loadUsers();
  }

  getPaginatedUsers() {
    return this.filteredUsers;
  }

  getTotalPages() {
    return this.totalPages;
  }

  getStatusClass(active: boolean): string {
    return active ? 'badge-active' : 'badge-inactive';
  }

  getStatusLabel(active: boolean): string {
    return active ? 'Actif' : 'Inactif';
  }

  getFullName(user: UserDto): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email;
  }

  deactivateUser(user: UserDto) {
    if (confirm(`Êtes-vous sûr de vouloir désactiver ${this.getFullName(user)}?`)) {
      this.adminUsersService.deactivateUser(user.id).subscribe({
        next: () => {
          this.successMessage = `${this.getFullName(user)} a été désactivé`;
          this.loadUsers();
        },
        error: (err) => {
          this.error = 'Erreur lors de la désactivation';
          console.error('Deactivate error:', err);
        }
      });
    }
  }

  reactivateUser(user: UserDto) {
    if (confirm(`Êtes-vous sûr de vouloir réactiver ${this.getFullName(user)}?`)) {
      this.adminUsersService.activateUser(user.id).subscribe({
        next: () => {
          this.successMessage = `${this.getFullName(user)} a été réactivé`;
          this.loadUsers();
        },
        error: (err) => {
          this.error = 'Erreur lors de la réactivation';
          console.error('Activate error:', err);
        }
      });
    }
  }

  nextPage() {
    if (this.currentPage < this.getTotalPages()) {
      this.currentPage++;
      this.loadUsers();
      window.scrollTo(0, 0);
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadUsers();
      window.scrollTo(0, 0);
    }
  }
}
