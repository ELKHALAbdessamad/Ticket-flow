export interface Ticket {
  id: number;
  bookingId: number;
  eventId: number;
  ticketTierName: string;
  ticketCode: string;
  status: 'ACTIVE' | 'USED' | 'CANCELLED';
  eventTitle?: string;
  issuedAt?: string;
  qrCodeData?: string;
}
