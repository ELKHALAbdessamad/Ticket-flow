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
  private readonly API_URL = '/api/v1/admin';

  /**
   * Récupérer la liste des utilisateurs avec pagination
   */
  getUsers(page: number = 0, size: number = 20): Observable<PageResponse<UserDto>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    
    return this.http.get<PageResponse<UserDto>>(`${this.API_URL}/users`, { params });
  }
}
