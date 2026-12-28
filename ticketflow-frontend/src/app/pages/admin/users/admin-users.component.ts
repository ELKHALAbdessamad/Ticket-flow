import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import {
  AdminUsersService,
  CreatableRole,
  EditableRole,
  KeycloakUserDto
} from '../../../services/admin-users.service';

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

  readonly editableRoles: EditableRole[] = ['CUSTOMER', 'ORGANIZER', 'ENTRY_AGENT', 'SUPPORT'];
  readonly creatableRoles: { value: CreatableRole; label: string }[] = [
    { value: 'ORGANIZER', label: 'Organisateur' },
    { value: 'ADMIN', label: 'Administrateur' },
    { value: 'ENTRY_AGENT', label: 'Agent d’entrée' },
    { value: 'SUPPORT', label: 'Support client' }
  ];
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

  newUser = {
    username: '',
    email: '',
    firstName: '',
    lastName: '',
    password: '',
    role: 'ORGANIZER' as CreatableRole,
    temporaryPassword: true
  };
  creating = false;
  createError: string | null = null;
  deletingId: string | null = null;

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

  openCreateDialog(dialog: HTMLDialogElement): void {
    this.createError = null;
    this.successMessage = null;
    this.newUser = {
      username: '',
      email: '',
      firstName: '',
      lastName: '',
      password: '',
      role: 'ORGANIZER',
      temporaryPassword: true
    };
    dialog.showModal();
  }

  submitCreateUser(dialog: HTMLDialogElement): void {
    if (this.creating) return;
    if (!this.newUser.username.trim() || !this.newUser.email.trim()
      || !this.newUser.firstName.trim() || !this.newUser.lastName.trim()
      || this.newUser.password.length < 8) {
      this.createError = 'Renseignez tous les champs (mot de passe : minimum 8 caractères).';
      return;
    }
    this.creating = true;
    this.createError = null;
    this.adminUsersService.createKeycloakUser({
      username: this.newUser.username.trim(),
      email: this.newUser.email.trim(),
      firstName: this.newUser.firstName.trim(),
      lastName: this.newUser.lastName.trim(),
      password: this.newUser.password,
      role: this.newUser.role,
      temporaryPassword: this.newUser.temporaryPassword
    }).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: created => {
        this.creating = false;
        this.newUser.password = '';
        dialog.close();
        this.successMessage = `Compte « ${created.username} » créé avec le rôle ${this.getRoleLabel(this.newUser.role)}.`;
        this.loadUsers();
      },
      error: error => {
        this.creating = false;
        this.createError = error.error?.detail || error.error?.message || this.httpError(error);
      }
    });
  }

  deleteUser(user: KeycloakUserDto): void {
    if (this.deletingId || !user.editable) return;
    if (!confirm(`Supprimer définitivement le compte « ${user.username} » ?`)) return;
    this.deletingId = user.id;
    this.error = null;
    this.successMessage = null;
    this.adminUsersService.deleteKeycloakUser(user.id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.deletingId = null;
          this.successMessage = `Compte « ${user.username} » supprimé.`;
          this.loadUsers();
        },
        error: error => {
          this.deletingId = null;
          this.error = error.error?.detail || this.httpError(error);
        }
      });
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

  getRoleLabel(role: string): string {
    const labels: Record<string, string> = {
      ADMIN: 'Administrateur',
      ORGANIZER: 'Organisateur',
      CUSTOMER: 'Client',
      ENTRY_AGENT: 'Agent d’entrée',
      SUPPORT: 'Support client'
    };
    return labels[role] ?? role;
  }

  formatRoles(roles: string[]): string {
    return roles.map(r => this.getRoleLabel(r)).join(', ') || '—';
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
      case 400: return 'Données invalides. Vérifiez les champs saisis.';
      case 401: return 'Votre session a expiré. Reconnectez-vous.';
      case 403: return 'Cette opération est réservée aux administrateurs autorisés.';
      case 404: return listing ? 'Le service de liste Keycloak est introuvable.' : 'Ce compte est introuvable dans Keycloak.';
      case 409: return 'Ce compte ou ce rôle est déjà existant ou protégé dans Keycloak.';
      case 503: return 'Keycloak est indisponible ou le compte de service ne dispose pas des permissions requises.';
      default: return 'L’opération a échoué. Réessayez.';
    }
  }
}
