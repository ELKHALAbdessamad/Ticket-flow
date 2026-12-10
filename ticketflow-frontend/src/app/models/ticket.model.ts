export interface Ticket {
  id: number;
  bookingId: number;
  eventId: number;
  tierName: string;
  ticketCode: string;
  status: 'ACTIVE' | 'USED' | 'CANCELLED';
  eventTitle?: string;
  eventDate?: string;
}
