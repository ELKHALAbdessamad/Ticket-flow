import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PromoDto {
  id: number;
  event_id: number | null;
  code: string;
  discount_percent: number;
  max_uses: number;
  used_count: number;
  min_amount: number;
  expires_at: string | null;
  active: number | boolean;
  created_at: string;
}

export interface PromoValidation {
  valid: boolean;
  reason?: string;
  code?: string;
  discountPercent?: number;
  discountAmount?: number;
  finalAmount?: number;
}

export interface ReviewDto {
  id: number;
  event_id: number;
  customer_name: string;
  rating: number;
  comment: string;
  verified: boolean | number;
  created_at: string;
}

export interface LiveStatsDto {
  eventId: number;
  issued: number;
  validated: number;
  remaining: number;
  cancelled: number;
  ratePercent: number;
  hourlyCheckins: { hour: string; count: number }[];
  checkedAt: string;
}

export interface ParticipantDto {
  id: number;
  ticketCode: string;
  customerName: string;
  customerEmail: string;
  tierName: string;
  status: string;
  validatedAt: string | null;
  issuedAt: string | null;
}

export interface DynamicQrDto {
  ticketCode: string;
  dynamicToken: string;
  expiresInSeconds: number;
  windowSeconds: number;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class ProFeaturesService {
  private readonly http = inject(HttpClient);
  private readonly BASE = '/api/v1/pro';

  myPromos(): Observable<PromoDto[]> {
    return this.http.get<PromoDto[]>(`${this.BASE}/promos/mine`);
  }

  createPromo(payload: { eventId?: number | null; code: string; discountPercent: number; maxUses: number; minAmount: number; expiresAt?: string | null }): Observable<PromoDto> {
    return this.http.post<PromoDto>(`${this.BASE}/promos`, payload);
  }

  togglePromo(id: number): Observable<PromoDto> {
    return this.http.patch<PromoDto>(`${this.BASE}/promos/${id}/toggle`, {});
  }

  validatePromo(code: string, eventId: number | null, amount: number): Observable<PromoValidation> {
    let params = new HttpParams().set('code', code).set('amount', amount.toString());
    if (eventId) params = params.set('eventId', eventId.toString());
    return this.http.get<PromoValidation>(`${this.BASE}/promos/validate`, { params });
  }

  trackReferral(eventId: number, refCode: string): Observable<unknown> {
    return this.http.post(`${this.BASE}/referrals/track`, { eventId, refCode });
  }

  myReferrals(): Observable<{ event_id: number; ref_code: string; clicks: number; updated_at: string }[]> {
    return this.http.get<{ event_id: number; ref_code: string; clicks: number; updated_at: string }[]>(`${this.BASE}/referrals/mine`);
  }

  joinWaitlist(eventId: number, tierName: string): Observable<{ joined: boolean; status: string }> {
    return this.http.post<{ joined: boolean; status: string }>(`${this.BASE}/waitlist`, { eventId, tierName });
  }

  waitlistForEvent(eventId: number): Observable<{ id: number; event_id: number; tier_name: string; customer_name: string; customer_email: string; status: string; created_at: string }[]> {
    return this.http.get<{ id: number; event_id: number; tier_name: string; customer_name: string; customer_email: string; status: string; created_at: string }[]>(`${this.BASE}/waitlist/event/${eventId}`);
  }

  reviewsForEvent(eventId: number): Observable<ReviewDto[]> {
    return this.http.get<ReviewDto[]>(`${this.BASE}/reviews/event/${eventId}`);
  }

  postReview(eventId: number, rating: number, comment: string): Observable<{ saved: boolean; verified: boolean }> {
    return this.http.post<{ saved: boolean; verified: boolean }>(`${this.BASE}/reviews`, { eventId, rating, comment });
  }

  dynamicQr(ticketId: number): Observable<DynamicQrDto> {
    return this.http.get<DynamicQrDto>(`${this.BASE}/tickets/${ticketId}/dynamic-qr`);
  }

  transferTicket(ticketId: number, recipientEmail: string, recipientName: string): Observable<{ transferred: boolean; oldCodeInvalidated: string; newTicketCode: string; recipientEmail: string }> {
    return this.http.post<{ transferred: boolean; oldCodeInvalidated: string; newTicketCode: string; recipientEmail: string }>(`${this.BASE}/tickets/${ticketId}/transfer`, { recipientEmail, recipientName });
  }

  myAnnouncements(): Observable<{ id: number; event_id: number; event_title: string; subject: string; message: string; recipients_count: number; created_at: string }[]> {
    return this.http.get<{ id: number; event_id: number; event_title: string; subject: string; message: string; recipients_count: number; created_at: string }[]>(`${this.BASE}/announcements/mine`);
  }

  recordAnnouncement(payload: { eventId: number; eventTitle: string; subject: string; message: string }): Observable<{ saved: boolean; recipientsCount: number; recipients: string[] }> {
    return this.http.post<{ saved: boolean; recipientsCount: number; recipients: string[] }>(`${this.BASE}/announcements`, payload);
  }

  sendBroadcastEmail(payload: { eventTitle: string; subject: string; message: string; recipients: string[] }): Observable<{ sent: number; failed: number; total: number }> {
    return this.http.post<{ sent: number; failed: number; total: number }>('/api/v1/notifications/broadcast', payload);
  }

  participantsForEvent(eventId: number): Observable<ParticipantDto[]> {
    return this.http.get<ParticipantDto[]>(`${this.BASE}/participants/event/${eventId}`);
  }

  listModeration(): Observable<{ id: number; event_id: number; event_title: string; action: string; reason: string; admin_name: string; created_at: string }[]> {
    return this.http.get<{ id: number; event_id: number; event_title: string; action: string; reason: string; admin_name: string; created_at: string }[]>(`${this.BASE}/moderation`);
  }

  addModeration(payload: { eventId: number; eventTitle: string; action: string; reason: string }): Observable<{ saved: boolean }> {
    return this.http.post<{ saved: boolean }>(`${this.BASE}/moderation`, payload);
  }

  liveStats(eventId: number): Observable<LiveStatsDto> {
    return this.http.get<LiveStatsDto>(`${this.BASE}/live/${eventId}`);
  }

  // Organizer follows (localStorage persisted for public showcase UX)
  followedOrganizers(): string[] {
    try { return JSON.parse(localStorage.getItem('tf_followed_orgs') || '[]'); } catch { return []; }
  }

  toggleFollowOrganizer(orgId: string): boolean {
    const list = this.followedOrganizers();
    const idx = list.indexOf(orgId);
    let followed = false;
    if (idx >= 0) { list.splice(idx, 1); } else { list.push(orgId); followed = true; }
    try { localStorage.setItem('tf_followed_orgs', JSON.stringify(list)); } catch {}
    return followed;
  }
}
