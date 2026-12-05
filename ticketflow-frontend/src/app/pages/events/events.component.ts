import { Component } from '@angular/core';
import { EventListComponent } from '../../components/event-list/event-list.component';
import { EventSearchComponent } from '../../components/event-search/event-search.component';
import { EventSearchParams } from '../../models/event.model';

@Component({
  standalone: true,
  imports: [EventSearchComponent, EventListComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss'
})
export class EventsComponent {
  searchParams: EventSearchParams = { page: 0, size: 12, sort: 'startDateTime', direction: 'asc' };

  onSearchChanged(params: EventSearchParams): void { this.searchParams = { ...params, page: 0 }; }
  onPageChanged(page: number): void { this.searchParams = { ...this.searchParams, page }; }
}
