export interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  active: boolean;
}

export interface BookingLineRequest { ticketTierId: number; quantity: number; }
export interface BookingRequest { eventId: number; customerId: number; lines: BookingLineRequest[]; idempotencyKey: string; }
export interface BookingLine { ticketTierName: string; quantity: number; unitPrice: number; subtotal: number; }
export interface Booking {
  id: number;
  bookingReference: string;
  customerId: number;
  status: string;
  totalAmount: number;
  currency: string;
  expiresAt?: string;
  lines: BookingLine[];
}
export interface PaymentRequest {
  bookingId: number;
  customerId: number;
  amount: number;
  currency: string;
  method: 'CREDIT_CARD' | 'DEBIT_CARD' | 'PAYPAL' | 'BANK_TRANSFER';
  idempotencyKey: string;
}
export interface Payment { paymentReference: string; status: string; bookingId: number; }
