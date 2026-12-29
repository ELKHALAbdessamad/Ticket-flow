import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Event, PageResponse, EventSearchParams, Category, Venue } from '../models/event.model';

@Injectable({
  providedIn: 'root'
})
export class EventService {
  private readonly apiUrl = `${environment.apiUrl}/api/v1`;

  constructor(private http: HttpClient) {}

  searchEvents(params: EventSearchParams): Observable<PageResponse<Event>> {
    let httpParams = new HttpParams();
    
    if (params.keyword) httpParams = httpParams.set('keyword', params.keyword);
    if (params.categoryId) httpParams = httpParams.set('categoryId', params.categoryId.toString());
    if (params.city) httpParams = httpParams.set('city', params.city);
    if (params.venue) httpParams = httpParams.set('venue', params.venue);
    if (params.dateFrom) httpParams = httpParams.set('dateFrom', this.toInstant(params.dateFrom));
    if (params.dateTo) httpParams = httpParams.set('dateTo', this.toInstant(params.dateTo, true));
    if (params.minPrice !== undefined) httpParams = httpParams.set('minPrice', params.minPrice.toString());
    if (params.maxPrice !== undefined) httpParams = httpParams.set('maxPrice', params.maxPrice.toString());
    if (params.page !== undefined) httpParams = httpParams.set('page', params.page.toString());
    if (params.size) httpParams = httpParams.set('size', params.size.toString());
    if (params.sort) httpParams = httpParams.set('sort', params.sort);
    if (params.direction) httpParams = httpParams.set('direction', params.direction);

    return this.http.get<PageResponse<Event>>(`${this.apiUrl}/events`, { params: httpParams });
  }

  getEvent(id: number): Observable<Event> {
    return this.http.get<Event>(`${this.apiUrl}/events/${id}`);
  }

  getManagedEvent(id: number): Observable<Event> {
    return this.http.get<Event>(`${this.apiUrl}/management/events/${id}`);
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.apiUrl}/categories`);
  }

  getVenues(): Observable<Venue[]> {
    return this.http.get<Venue[]>(`${this.apiUrl}/venues`);
  }

  createEvent(payload: any): Observable<Event> {
    return this.http.post<Event>(`${this.apiUrl}/events`, payload);
  }

  updateEvent(id: number, payload: any): Observable<Event> {
    return this.http.put<Event>(`${this.apiUrl}/events/${id}`, payload);
  }

  deleteEvent(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/events/${id}`);
  }

  getMyEvents(page = 0, size = 20): Observable<PageResponse<Event>> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return this.http.get<PageResponse<Event>>(`${this.apiUrl}/events/organizer/me`, { params });
  }

  // Ticket Tier operations
  createTicketTier(eventId: number, payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/events/${eventId}/ticket-tiers`, payload);
  }

  updateTicketTier(tierId: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/ticket-tiers/${tierId}`, payload);
  }

  deleteTicketTier(tierId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/ticket-tiers/${tierId}`);
  }

  getTicketTiers(eventId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/events/${eventId}/ticket-tiers`);
  }

  // Admin: Get all events (public endpoint, returns published events)
  getAllEvents(page = 0, size = 100): Observable<PageResponse<Event>> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return this.http.get<PageResponse<Event>>(`${this.apiUrl}/events`, { params });
  }

  // Admin CRUD for categories
  createCategory(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/categories`, payload);
  }

  updateCategory(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/categories/${id}`, payload);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/categories/${id}`);
  }

  // Admin CRUD for venues
  createVenue(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/venues`, payload);
  }

  updateVenue(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/venues/${id}`, payload);
  }

  deleteVenue(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/venues/${id}`);
  }

  // Admin: Get all events (including drafts/closed)
  getAdminAllEvents(page = 0, size = 100): Observable<PageResponse<Event>> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return this.http.get<PageResponse<Event>>(`${this.apiUrl}/admin/events`, { params });
  }

  /**
   * Récupérer tous les événements ADMIN en parcourant toutes les pages
   * Max 100 par page, fetch itérativement jusqu'au bout
   */
  getAllAdminEventsForDashboard(): Observable<Event[]> {
    return new Observable(subscriber => {
      let allEvents: Event[] = [];
      let currentPage = 0;
      const pageSize = 100;
      let hasMore = true;

      const fetchPage = () => {
        this.getAdminAllEvents(currentPage, pageSize).subscribe({
          next: (page) => {
            const events = page.content || [];
            allEvents = [...allEvents, ...events];
            
            // Vérifier s'il y a d'autres pages
            if (currentPage + 1 < page.totalPages) {
              currentPage++;
              fetchPage();
            } else {
              subscriber.next(allEvents);
              subscriber.complete();
            }
          },
          error: (err) => subscriber.error(err)
        });
      };

      fetchPage();
    });
  }

  // Event state transition methods
  publishEvent(eventId: number): Observable<Event> {
    return this.http.patch<Event>(`${this.apiUrl}/events/${eventId}/publish`, {});
  }

  closeEvent(eventId: number): Observable<Event> {
    return this.http.patch<Event>(`${this.apiUrl}/events/${eventId}/close`, {});
  }

  cancelEvent(eventId: number): Observable<Event> {
    return this.http.patch<Event>(`${this.apiUrl}/events/${eventId}/cancel`, {});
  }

  archiveEvent(eventId: number): Observable<Event> {
    return this.http.patch<Event>(`${this.apiUrl}/events/${eventId}/archive`, {});
  }

  // Ticket Type Templates (ADMIN reference data)
  getTicketTypeTemplates(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/ticket-type-templates`);
  }

  createTicketTypeTemplate(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/ticket-type-templates`, payload);
  }

  updateTicketTypeTemplate(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/ticket-type-templates/${id}`, payload);
  }

  deleteTicketTypeTemplate(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/ticket-type-templates/${id}`);
  }

  private toInstant(date: string, endOfDay = false): string {
    const time = endOfDay ? 'T23:59:59.999' : 'T00:00:00.000';
    return new Date(`${date}${time}`).toISOString();
  }
}
