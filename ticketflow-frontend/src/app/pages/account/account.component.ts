import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../auth/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss'
})
export class AccountComponent {
  constructor(public auth: AuthService) {}

  get fullName(): string {
    const first = this.auth.firstName;
    const last = this.auth.lastName;
    if (first && last) return `${first} ${last}`;
    if (first) return first;
    return 'Utilisateur';
  }
}
