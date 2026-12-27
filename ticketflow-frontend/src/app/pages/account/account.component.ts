import { Component } from '@angular/core';
import { AuthService } from '../../auth/auth.service';

@Component({
  standalone: true,
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss'
})
export class AccountComponent {
  constructor(public auth: AuthService) {}

  editing = false;
  error = '';

  async editProfile(): Promise<void> {
    this.editing = true;
    this.error = '';
    try {
      await this.auth.editProfile();
    } catch {
      this.error = 'Impossible d’ouvrir le formulaire de modification du profil.';
    } finally {
      this.editing = false;
    }
  }

  get roleLabel(): string {
    const labels: Record<string, string> = {
      ADMIN: 'Administrateur',
      ORGANIZER: 'Organisateur',
      ENTRY_AGENT: 'Agent d’entrée',
      CUSTOMER: 'Client'
    };
    return this.auth.workspace ? labels[this.auth.workspace] ?? this.auth.workspace : 'Utilisateur';
  }

  get fullName(): string {
    const first = this.auth.firstName;
    const last = this.auth.lastName;
    if (first && last) return `${first} ${last}`;
    if (first) return first;
    return 'Utilisateur';
  }
}
