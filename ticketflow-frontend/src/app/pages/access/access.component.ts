import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

export interface AccessPage {
  title: string;
  description: string;
  notice: string;
}

@Component({
  standalone: true,
  imports: [RouterLink],
  templateUrl: './access.component.html',
  styleUrl: './access.component.scss'
})
export class AccessComponent {
  private readonly route = inject(ActivatedRoute);
  readonly page: AccessPage = this.route.snapshot.data['page'];
  readonly eventId = this.route.snapshot.paramMap.get('id');
}
