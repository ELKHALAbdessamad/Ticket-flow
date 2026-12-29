export type BookingStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'PAYMENT_FAILED';

export interface BookingLine {
  id: number;
  eventId: number;
  eventTitle: string;
  ticketTierId: number;
  ticketTierName: string;
  unitPrice: number;
  quantity: number;
  lineTotal?: number;
}

export interface Booking {
  id: number;
  bookingReference: string;
  customerId: number;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  createdAt: string;
  updatedAt?: string;
  expiresAt?: string;
  confirmedAt?: string;
  cancelledAt?: string;
  lines: BookingLine[];
}
