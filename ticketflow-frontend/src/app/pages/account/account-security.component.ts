import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-account-security',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="sec-page container" tabindex="-1">
      <a routerLink="/compte" class="back-link">← Retour à mon profil</a>
      <header>
        <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
        <h1>Centre de sécurité &amp; 2FA</h1>
        <p class="lead">Renforcez la protection de votre compte {{ auth.email }} avec la double authentification TOTP et le contrôle de vos sessions.</p>
      </header>

      <div class="sec-grid">
        <article class="card surface">
          <h2>Double authentification (2FA / TOTP)</h2>
          <p>Associez Google Authenticator ou FreeOTP à votre compte pour sécuriser vos accès ADMIN, ORGANIZER, SUPPORT ou CLIENT.</p>
          <button type="button" class="btn-primary" (click)="setup2fa()">Configurer le 2FA</button>
        </article>

        <article class="card surface">
          <h2>Mot de passe &amp; identité</h2>
          <p>Modifiez votre mot de passe sur le portail sécurisé TicketFlow / Keycloak avec chiffrement PKCE S256.</p>
          <button type="button" class="btn-secondary" (click)="auth.changePassword()">Changer mon mot de passe</button>
        </article>

        <article class="card surface">
          <h2>Session active</h2>
          <p>Connecté en tant que <strong>{{ auth.username }}</strong> · Espace : <strong>{{ auth.workspace || 'CUSTOMER' }}</strong>.</p>
          <button type="button" class="btn-danger" (click)="auth.logout()">Se déconnecter de cet appareil</button>
        </article>
      </div>
      @if (notice) { <p class="notice">{{ notice }}</p> }
    </main>
  `,
  styles: [`
    .sec-page { padding-block: clamp(1.75rem, 4vw, 3rem); display: grid; gap: 1.25rem; max-width: 960px; }
    .back-link { color: var(--primary-color); font-weight: 620; text-decoration: none; font-size: .88rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); }
    h1 { margin: .25rem 0 .35rem; font-size: clamp(1.7rem, 3.5vw, 2.3rem); color: var(--heading-color); }
    h2 { margin: 0; font-size: 1.1rem; color: var(--heading-color); }
    .lead { margin: 0; color: var(--text-secondary); }
    .sec-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: 1rem; }
    .surface { background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: var(--radius-md); }
    .card { padding: 1.35rem; display: grid; gap: .75rem; align-content: start; }
    .card p { margin: 0; font-size: .9rem; color: var(--text-secondary); line-height: 1.5; }
    .btn-primary, .btn-secondary, .btn-danger { min-height: 40px; padding: 0 1rem; border-radius: var(--radius-sm); font: inherit; font-weight: 650; cursor: pointer; justify-self: start; }
    .btn-primary { border: none; background: var(--primary-color); color: #fff; }
    .btn-secondary { border: 1px solid var(--border-color); background: var(--bg-primary); color: var(--text-primary); }
    .btn-danger { border: 1px solid #d68d8d; background: #fff; color: #8f1d1d; }
    .notice { margin: 0; color: var(--primary-color); font-weight: 600; font-size: .88rem; }
  `]
})
export class AccountSecurityComponent {
  readonly auth = inject(AuthService);
  notice = '';

  async setup2fa(): Promise<void> {
    try {
      await this.auth.configureOtp();
    } catch {
      this.notice = 'Impossible d’ouvrir la configuration TOTP dans Keycloak.';
    }
  }
}
