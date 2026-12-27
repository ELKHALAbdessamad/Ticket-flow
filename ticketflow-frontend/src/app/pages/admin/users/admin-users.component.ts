import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AdminUsersService, EditableRole, KeycloakUserDto } from '../../../services/admin-users.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.scss']
})
export class AdminUsersComponent implements OnInit {
  private readonly adminUsersService = inject(AdminUsersService);
  private readonly destroy = inject(DestroyRef);
  private listing?: Subscription;

  readonly editableRoles: EditableRole[] = ['CUSTOMER', 'ORGANIZER'];
  readonly pageSize = 10;
  users: KeycloakUserDto[] = [];
  loading = false;
  error: string | null = null;
  successMessage: string | null = null;
  searchQuery = '';
  currentPage = 1;
  totalUsers = 0;
  totalPages = 0;

  selectedUser: KeycloakUserDto | null = null;
  selectedRole: EditableRole | null = null;
  saving = false;
  roleError: string | null = null;

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.listing?.unsubscribe();
    this.loading = true;
    this.error = null;
    this.listing = this.adminUsersService.getKeycloakUsers(this.currentPage - 1, this.pageSize, this.searchQuery.trim())
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: response => {
          this.users = response.content;
          this.totalUsers = response.totalElements;
          this.totalPages = response.totalPages;
          this.loading = false;
        },
        error: error => {
          this.users = [];
          this.totalUsers = 0;
          this.totalPages = 0;
          this.error = this.httpError(error, true);
          this.loading = false;
        }
      });
  }

  onSearchChange(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  getFullName(user: KeycloakUserDto): string {
    return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username;
  }

  isInherited(user: KeycloakUserDto, role: EditableRole): boolean {
    return user.roles.includes(role) && !user.directRoles.includes(role);
  }

  startRoleEdit(user: KeycloakUserDto, dialog: HTMLDialogElement): void {
    this.selectedUser = user;
    this.selectedRole = this.editableRoles.find(role => !this.isInherited(user, role)) ?? null;
    this.roleError = null;
    this.successMessage = null;
    dialog.showModal();
  }

  getRoleAction(user: KeycloakUserDto, role: EditableRole): string {
    return user.directRoles.includes(role) ? 'Retirer' : 'Attribuer';
  }

  confirmRoleChange(dialog: HTMLDialogElement): void {
    const user = this.selectedUser;
    const role = this.selectedRole;
    if (!user?.editable || !role || this.isInherited(user, role) || this.saving) return;
    this.saving = true;
    this.roleError = null;
    this.adminUsersService.setRole(user.id, role, !user.directRoles.includes(role))
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.saving = false;
          this.successMessage = 'Rôle mis à jour dans Keycloak.';
          dialog.close();
          this.loadUsers();
        },
        error: error => {
          this.saving = false;
          this.roleError = this.httpError(error);
        }
      });
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadUsers();
  }

  private httpError(error: HttpErrorResponse, listing = false): string {
    switch (error.status) {
      case 401: return 'Votre session a expiré. Reconnectez-vous.';
      case 403: return 'Cette opération est réservée aux administrateurs autorisés.';
      case 404: return listing ? 'Le service de liste Keycloak est introuvable.' : 'Ce compte est introuvable dans Keycloak.';
      case 409: return 'Ce rôle ne peut pas être modifié ici. Vérifiez sa configuration dans Keycloak.';
      case 503: return 'Keycloak est indisponible ou le compte de service ne dispose pas des permissions requises.';
      default: return 'L’opération a échoué. Réessayez.';
    }
  }
}
