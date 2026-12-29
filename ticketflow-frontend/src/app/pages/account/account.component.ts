import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss'
})
export class AccountComponent {
  constructor(public auth: AuthService) {}

  editing = false;
  inlineEditing = false;
  savedNotice = '';
  error = '';
  prefsSaved = false;

  // Local profile complements editable directly on the same page
  phone = this.readString('tf_prof_phone');
  city = this.readString('tf_prof_city');
  bio = this.readString('tf_prof_bio');
  avatarDataUrl = this.readString('tf_prof_avatar');

  emailConfirmations = this.readPref('tf_pref_email_confirm', true);
  reminderDayBefore = this.readPref('tf_pref_reminder_24h', true);
  reminderTwoHours = this.readPref('tf_pref_reminder_2h', true);

  saveInlineProfile(): void {
    try {
      const k = this.userKey;
      localStorage.setItem(`tf_prof_phone_${k}`, this.phone.trim());
      localStorage.setItem(`tf_prof_city_${k}`, this.city.trim());
      localStorage.setItem(`tf_prof_bio_${k}`, this.bio.trim());
      if (this.avatarDataUrl) {
        localStorage.setItem(`tf_prof_avatar_${k}`, this.avatarDataUrl);
      }
      this.inlineEditing = false;
      this.savedNotice = 'Informations complémentaires enregistrées sur cet appareil.';
      window.setTimeout(() => { this.savedNotice = ''; }, 3000);
    } catch {
      this.error = 'Impossible d’enregistrer le profil localement.';
    }
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !file.type.startsWith('image/') || file.size > 1_500_000) {
      this.error = 'Choisissez une image inférieure à 1,5 Mo.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.avatarDataUrl = String(reader.result || '');
      this.error = '';
    };
    reader.readAsDataURL(file);
  }

  async editProfile(): Promise<void> {
    this.editing = true;
    this.error = '';
    try {
      await this.auth.editProfile();
    } catch {
      this.error = 'Impossible d’ouvrir le formulaire de modification d’identité Keycloak.';
    } finally {
      this.editing = false;
    }
  }

  async changePassword(): Promise<void> {
    this.editing = true;
    this.error = '';
    try {
      await this.auth.changePassword();
    } catch {
      this.error = 'Impossible d’ouvrir le formulaire de changement de mot de passe Keycloak.';
    } finally {
      this.editing = false;
    }
  }

  savePreferences(): void {
    try {
      localStorage.setItem('tf_pref_email_confirm', this.emailConfirmations ? '1' : '0');
      localStorage.setItem('tf_pref_reminder_24h', this.reminderDayBefore ? '1' : '0');
      localStorage.setItem('tf_pref_reminder_2h', this.reminderTwoHours ? '1' : '0');
      this.prefsSaved = true;
      window.setTimeout(() => { this.prefsSaved = false; }, 2200);
    } catch {
      this.prefsSaved = false;
    }
  }

  get roleLabel(): string {
    const labels: Record<string, string> = {
      ADMIN: 'Administrateur',
      ORGANIZER: 'Organisateur',
      ENTRY_AGENT: 'Agent d’entrée',
      SUPPORT: 'Support client',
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

  private get userKey(): string {
    return this.auth.username || this.auth.email || 'default';
  }

  private readString(prefix: string): string {
    try { return localStorage.getItem(`${prefix}_${this.userKey}`) ?? ''; } catch { return ''; }
  }

  private readPref(key: string, fallback: boolean): boolean {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value === '1';
    } catch {
      return fallback;
    }
  }
}
