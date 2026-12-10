export interface Booking {
  id: number;
  customerId: number;
  eventId: number;
  tierName: string;
  quantity: number;
  totalPrice: number;
  bookingReference: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
  eventTitle?: string;
  eventDate?: string;
}
