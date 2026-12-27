import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  const api = environment.apiUrl + '/api/v1';
  let service: CheckoutService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), CheckoutService,
        { provide: AuthService, useValue: { email: 'test@example.com', firstName: 'Test', lastName: 'User' } }]
    });
    service = TestBed.inject(CheckoutService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('creates a customer when the Keycloak email has no profile', () => {
    service.getOrCreateCustomer().subscribe(customer => expect(customer.id).toBe(7));
    http.expectOne(request => request.url.endsWith('/customers/by-email') && request.params.get('email') === 'test@example.com').flush({}, { status: 404, statusText: 'Not Found' });
    const create = http.expectOne(api + '/customers');
    expect(create.request.body).toEqual({ firstName: 'Test', lastName: 'User', email: 'test@example.com' });
    create.flush({ id: 7 });
  });

  it('reserves and processes payment in order', () => {
    service.reserveAndPay(12, 31, 2).subscribe(result => expect(result.payment.status).toBe('SUCCEEDED'));
    http.expectOne(request => request.url.includes('/customers/by-email')).flush({ id: 7 });
    const booking = http.expectOne(api + '/bookings');
    expect(booking.request.body.eventId).toBe(12);
    expect(booking.request.body.customerId).toBe(7);
    expect(booking.request.body.lines).toEqual([{ ticketTierId: 31, quantity: 2 }]);
    booking.flush({ id: 99, totalAmount: 24, currency: 'EUR', bookingReference: 'BK-99' });
    const payment = http.expectOne(api + '/payments');
    expect(payment.request.body.bookingId).toBe(99);
    expect(booking.request.body.idempotencyKey).toBeTruthy();
    expect(payment.request.body.idempotencyKey).toBe(booking.request.body.idempotencyKey);
    payment.flush({ paymentReference: 'PAY-99' });
    http.expectOne(api + '/payments/PAY-99/process').flush({ status: 'SUCCEEDED' });
  });
});
