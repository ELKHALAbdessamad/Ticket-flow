import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ServiceHealth {
  name: string;
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  lastCheck: string;
  details?: string;
}

export interface AuditLog {
  id: number;
  timestamp: string;
  action: string;
  resource: string;
  resourceId: string;
  resourceName: string;
  actor: string;
  status: 'SUCCESS' | 'FAILURE';
  details?: string;
}

export interface AuditLogsPage {
  content: AuditLog[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface HealthCheckResponse {
  timestamp: string;
  services: ServiceHealth[];
}

export interface CurrencyAmount {
  currency: string;
  amount: number;
}

export interface AdminOverviewResponse {
  generatedAt: string;
  bookings: {
    available: boolean;
    totalBookings?: number;
    confirmedBookings?: number;
    pendingPaymentBookings?: number;
    cancelledBookings?: number;
    expiredBookings?: number;
    paymentFailedBookings?: number;
    confirmedPlaces?: number;
    confirmedRevenue?: CurrencyAmount[];
  };
  tickets: {
    available: boolean;
    totalTickets?: number;
    issuedTickets?: number;
    validatedTickets?: number;
    cancelledTickets?: number;
    activeGroups?: number;
  };
  payments: {
    available: boolean;
    totalPayments?: number;
    successfulPayments?: number;
    pendingPayments?: number;
    processingPayments?: number;
    failedPayments?: number;
    refundedPayments?: number;
    successfulRevenue?: CurrencyAmount[];
  };
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/v1/admin';

  getOverview(): Observable<AdminOverviewResponse> {
    return this.http.get<AdminOverviewResponse>(`${this.apiUrl}/overview`);
  }

  checkHealth(): Observable<HealthCheckResponse> {
    return this.http.get<HealthCheckResponse>(`${this.apiUrl}/health`);
  }

  getCachedHealth(): Observable<HealthCheckResponse> {
    return this.http.get<HealthCheckResponse>(`${this.apiUrl}/health/cached`);
  }

  getAuditLogs(
    page: number = 0,
    size: number = 20,
    action?: string,
    resource?: string,
    status?: string,
    search?: string
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (action) params = params.set('action', action);
    if (resource) params = params.set('resource', resource);
    if (status) params = params.set('status', status);
    if (search) params = params.set('search', search);

    return this.http.get<any>(`${this.apiUrl}/audit-logs`, { params });
  }

  logAction(action: string, resource: string, resourceId: string, resourceName: string, details?: string): Observable<AuditLog> {
    const request = {
      action,
      resource,
      resourceId,
      resourceName,
      details: details || ''
    };
    return this.http.post<AuditLog>(`${this.apiUrl}/audit-logs`, request);
  }
}
