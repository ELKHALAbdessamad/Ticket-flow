import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface UserDto {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  active: boolean;
  createdAt?: string;
}

export type EditableRole = 'CUSTOMER' | 'ORGANIZER' | 'ENTRY_AGENT' | 'SUPPORT';
export type CreatableRole = 'ORGANIZER' | 'ADMIN' | 'ENTRY_AGENT' | 'SUPPORT';
export type BusinessRole = EditableRole | 'ADMIN';

export interface CreateKeycloakUserRequest {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  role: CreatableRole;
  temporaryPassword?: boolean;
}

export interface KeycloakUserDto {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  active: boolean;
  createdAt: string | null;
  roles: BusinessRole[];
  directRoles: BusinessRole[];
  editable: boolean;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminUsersService {
  private readonly http = inject(HttpClient);
  private readonly API_URL = '/api/v1';

  /**
   * Récupérer la liste des utilisateurs avec pagination
   * Appelle /api/v1/admin/users (protégé ADMIN)
   */
  getUsers(page: number = 0, size: number = 20): Observable<PageResponse<UserDto>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    
    return this.http.get<PageResponse<UserDto>>(`${this.API_URL}/admin/users`, { params });
  }

  /**
   * Activer un utilisateur
   * PATCH /api/v1/customers/{id}/activate
   */
  activateUser(userId: number): Observable<UserDto> {
    return this.http.patch<UserDto>(`${this.API_URL}/customers/${userId}/activate`, {});
  }

  /**
   * Désactiver un utilisateur
   * PATCH /api/v1/customers/{id}/deactivate
   */
  deactivateUser(userId: number): Observable<UserDto> {
    return this.http.patch<UserDto>(`${this.API_URL}/customers/${userId}/deactivate`, {});
  }

  getKeycloakUsers(page: number, size: number, search: string): Observable<PageResponse<KeycloakUserDto>> {
    const params = new HttpParams().set('page', page).set('size', size).set('search', search);
    return this.http.get<PageResponse<KeycloakUserDto>>(`${this.API_URL}/admin/users/keycloak`, { params });
  }

  setRole(userId: string, role: EditableRole, assigned: boolean): Observable<void> {
    return this.http.put<void>(`${this.API_URL}/admin/users/keycloak/${encodeURIComponent(userId)}/roles/${role}`, { assigned });
  }

  createKeycloakUser(payload: CreateKeycloakUserRequest): Observable<KeycloakUserDto> {
    return this.http.post<KeycloakUserDto>(`${this.API_URL}/admin/users/keycloak`, payload);
  }

  deleteKeycloakUser(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/admin/users/keycloak/${encodeURIComponent(userId)}`);
  }
}
