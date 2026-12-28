import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Booking } from '../models/booking.model';
import { environment } from '../../environments/environment';

export interface OrganizerBookingRow {
  bookingReference: string;
  createdAt: string;
  status: string;
  currency: string;
  quantity: number;
  totalAmount: number;
}

export interface EventInventoryItem {
  id: number;
  eventId: number;
  ticketTierId: number;
  totalQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
  availableQuantity: number;
}

interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/bookings`;

  getMyBookings(page = 0, size = 20): Observable<Booking[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    
    return this.http.get<PageResponse<Booking>>(`${this.baseUrl}/customer/me`, { params })
      .pipe(map(response => response.content));
  }

  getOrganizerBookings(eventId: number, status: string | null, page: number, size: number, createdFrom?: string, createdBefore?: string) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) params = params.set('status', status);
    if (createdFrom) params = params.set('createdFrom', createdFrom);
    if (createdBefore) params = params.set('createdBefore', createdBefore);
    return this.http.get<PageResponse<OrganizerBookingRow>>(
      `${this.baseUrl}/organizer/events/${eventId}`, { params }
    );
  }

  getBooking(id: number): Observable<Booking> {
    return this.http.get<Booking>(`${this.baseUrl}/${id}`);
  }

  cancelBooking(id: number): Observable<Booking> {
    return this.http.patch<Booking>(`${this.baseUrl}/${id}/cancel`, {});
  }

  getEventInventory(eventId: number): Observable<EventInventoryItem[]> {
    return this.http.get<EventInventoryItem[]>(`${environment.apiUrl}/api/v1/inventory/events/${eventId}`);
  }
}
