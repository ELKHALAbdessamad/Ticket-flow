export interface Ticket {
  id: number;
  bookingId: number;
  eventId: number;
  ticketTierName: string;
  ticketCode: string;
  status: 'ISSUED' | 'VALIDATED' | 'CANCELLED';
  eventTitle?: string;
  issuedAt?: string;
  validatedAt?: string;
  qrCodeData?: string;
}

export interface TicketGroup {
  id: number;
  groupCode: string;
  bookingId: number;
  eventId: number;
  eventTitle: string;
  tierSummary: string;
  totalPlaces: number;
  remainingPlaces: number;
  validatedPlaces: number;
  cancelledPlaces: number;
  qrCodeData?: string;
}

export interface TicketEventInfo {
  title: string;
  startDateTime: string;
  venue: string;
}
