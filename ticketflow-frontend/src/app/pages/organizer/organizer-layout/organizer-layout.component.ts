import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../auth/auth.service';

@Component({
  selector: 'app-organizer-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './organizer-layout.component.html',
  styleUrls: ['./organizer-layout.component.scss']
})
export class OrganizerLayoutComponent {
  private readonly auth = inject(AuthService);

  get userDisplayName(): string {
    return this.auth.firstName || this.auth.username;
  }

  logout() {
    this.auth.logout();
  }
}
