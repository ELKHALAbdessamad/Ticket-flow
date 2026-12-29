import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { Booking, BookingRequest, Customer, Payment, PaymentRequest } from '../models/checkout.model';

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/api/v1`;

  getOrCreateCustomer(): Observable<Customer> {
    const email = this.auth.email;
    const params = new HttpParams().set('email', email);
    return this.http.get<Customer>(`${this.baseUrl}/customers/by-email`, { params }).pipe(
      catchError(error => error.status === 404
        ? this.http.post<Customer>(`${this.baseUrl}/customers`, {
            firstName: this.auth.firstName || 'Client',
            lastName: this.auth.lastName || 'TicketFlow',
            email
          })
        : throwError(() => error))
    );
  }

  createBooking(request: BookingRequest): Observable<Booking> {
    return this.http.post<Booking>(`${this.baseUrl}/bookings`, request);
  }

  createPayment(request: PaymentRequest): Observable<Payment> {
    return this.http.post<Payment>(`${this.baseUrl}/payments`, request).pipe(
      switchMap(payment => this.http.post<Payment>(`${this.baseUrl}/payments/${payment.paymentReference}/process`, {}))
    );
  }

  reserveAndPay(
    eventId: number,
    ticketTierId: number,
    quantity: number,
    key = this.newAttemptKey(),
    method: 'CREDIT_CARD' | 'DEBIT_CARD' | 'PAYPAL' | 'BANK_TRANSFER' = 'CREDIT_CARD'
  ): Observable<{ booking: Booking; payment: Payment }> {
    return this.getOrCreateCustomer().pipe(
      switchMap(customer => {
        const bookingRequest: BookingRequest = { eventId, customerId: customer.id, lines: [{ ticketTierId, quantity }], idempotencyKey: key };
        return this.createBooking(bookingRequest).pipe(
          switchMap(booking => this.createPayment({ bookingId: booking.id, customerId: customer.id, amount: booking.totalAmount, currency: booking.currency, method, idempotencyKey: key })
            .pipe(switchMap(payment => [{ booking, payment }])))
        );
      })
    );
  }

  newAttemptKey(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
