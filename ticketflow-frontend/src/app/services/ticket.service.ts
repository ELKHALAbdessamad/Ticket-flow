import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Ticket, TicketEventInfo, TicketGroup } from '../models/ticket.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/tickets`;

  getMyTickets(): Observable<Ticket[]> {
    return this.http.get<Ticket[]>(`${this.baseUrl}/customer/me`);
  }

  getMyTicketGroups(): Observable<TicketGroup[]> {
    return this.http.get<TicketGroup[]>(`${this.baseUrl}/customer/me/groups`);
  }

  getTicketEventInfo(ticketId: number): Observable<TicketEventInfo> {
    return this.http.get<TicketEventInfo>(`${this.baseUrl}/customer/me/${ticketId}/event-info`);
  }

  getTicket(id: number): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.baseUrl}/${id}`);
  }
}
