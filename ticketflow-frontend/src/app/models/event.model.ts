export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED';

export interface Venue {
  id: number;
  name: string;
  address: string;
  city: string;
  country: string;
  description?: string;
  capacity: number;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
}

export interface TicketTier {
  id: number;
  eventId: number;
  name: string;
  description?: string;
  price: number;
  quantity: number;
  salesStartDate: string;
  salesEndDate: string;
}

export interface Event {
  id: number;
  title: string;
  description: string;
  startDateTime: string;
  endDateTime: string;
  imageUrl?: string;
  status: EventStatus;
  venue: Venue;
  category: Category;
  capacity: number;
  ticketTiers: TicketTier[];
  createdAt: string;
  updatedAt: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface EventSearchParams {
  keyword?: string;
  categoryId?: number;
  city?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  size?: number;
  sort?: 'title' | 'startDateTime' | 'createdAt' | 'updatedAt';
  direction?: 'asc' | 'desc';
}
