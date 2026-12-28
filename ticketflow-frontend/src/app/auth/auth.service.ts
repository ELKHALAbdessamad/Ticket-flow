import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import Keycloak, { KeycloakInstance, KeycloakProfile } from 'keycloak-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak: KeycloakInstance = new Keycloak(environment.keycloak);
  private readonly authenticatedSubject = new BehaviorSubject<boolean>(false);
  readonly authenticated$ = this.authenticatedSubject.asObservable();
  private initialization?: Promise<void>;
  private refreshInFlight?: Promise<string | undefined>;
  private profile?: KeycloakProfile;

  get isAuthenticated(): boolean { return this.authenticatedSubject.value; }
  get token(): string | undefined { return this.keycloak.token; }
  get username(): string { return this.profile?.username ?? this.keycloak.tokenParsed?.['preferred_username'] ?? ''; }
  get email(): string { return this.profile?.['email'] as string ?? this.keycloak.tokenParsed?.['email'] ?? this.username; }
  get firstName(): string { return this.profile?.['firstName'] as string ?? this.keycloak.tokenParsed?.['given_name'] ?? this.username; }
  get lastName(): string { return this.profile?.['lastName'] as string ?? this.keycloak.tokenParsed?.['family_name'] ?? ''; }

  initialize(): Promise<void> {
    return this.initialization ??= this.initializeKeycloak();
  }

  private async initializeKeycloak(): Promise<void> {
    try {
      const authenticated = await Promise.race([
        this.keycloak.init({ onLoad: 'check-sso', pkceMethod: 'S256', silentCheckSsoRedirectUri: `${window.location.origin}/assets/silent-check-sso.html`, checkLoginIframe: false }),
        new Promise<boolean>(resolve => window.setTimeout(() => resolve(false), 2500))
      ]);
      this.authenticatedSubject.next(authenticated);
      if (authenticated) await this.loadProfile();
    } catch (error) {
      console.warn('Keycloak est indisponible; le catalogue public reste accessible.', error);
      this.authenticatedSubject.next(false);
    }
  }

  get workspace(): 'ADMIN' | 'ORGANIZER' | 'ENTRY_AGENT' | 'SUPPORT' | 'CUSTOMER' | undefined {
    return (['ADMIN', 'ORGANIZER', 'ENTRY_AGENT', 'SUPPORT', 'CUSTOMER'] as const).find(role => this.hasRole(role));
  }

  get workspacePath(): string {
    if (this.workspace === 'ADMIN') return '/administration';
    if (this.workspace === 'ORGANIZER') return '/organizer/dashboard';
    if (this.workspace === 'ENTRY_AGENT') return '/controle-entrees';
    if (this.workspace === 'SUPPORT') return '/support';
    return '/evenements';
  }

  async editProfile(): Promise<void> {
    await this.keycloak.login({ action: 'UPDATE_PROFILE', redirectUri: `${window.location.origin}/compte` });
  }

  async changePassword(): Promise<void> {
    await this.keycloak.login({ action: 'UPDATE_PASSWORD', redirectUri: `${window.location.origin}/compte` });
  }

  async configureOtp(): Promise<void> {
    await this.keycloak.login({ action: 'CONFIGURE_TOTP', redirectUri: `${window.location.origin}/compte/securite` });
  }

  async login(returnTo?: string): Promise<void> {
    const redirectUri = new URL('/apres-connexion', window.location.origin);
    if (returnTo) redirectUri.searchParams.set('retour', returnTo);
    await this.keycloak.login({ redirectUri: redirectUri.href });
  }
  async register(): Promise<void> { await this.keycloak.register({ redirectUri: `${window.location.origin}/apres-connexion` }); }
  async loginWithGoogle(): Promise<void> { await this.keycloak.login({ idpHint: 'google', prompt: 'select_account', redirectUri: `${window.location.origin}/apres-connexion` }); }
  async loginWithApple(): Promise<void> { await this.keycloak.login({ idpHint: 'apple', redirectUri: `${window.location.origin}/apres-connexion` }); }
  async logout(): Promise<void> { await this.keycloak.logout({ redirectUri: window.location.origin }); this.authenticatedSubject.next(false); this.profile = undefined; }

  async updateToken(): Promise<string | undefined> {
    if (!this.isAuthenticated) return undefined;
    if (this.refreshInFlight) return this.refreshInFlight;
    this.refreshInFlight = (async () => {
      try {
        await this.keycloak.updateToken(30);
        return this.keycloak.token;
      } catch (error) {
        console.warn('Le jeton Keycloak n’a pas pu être renouvelé.', error);
        this.authenticatedSubject.next(false);
        return undefined;
      } finally {
        this.refreshInFlight = undefined;
      }
    })();
    return this.refreshInFlight;
  }

  hasRole(role: string): boolean { return (this.keycloak.tokenParsed?.['realm_access']?.['roles'] as string[] | undefined)?.includes(role) ?? false; }
  hasAnyRole(roles: string[]): boolean { return roles.length === 0 || roles.some(role => this.hasRole(role)); }
  private async loadProfile(): Promise<void> { try { this.profile = await this.keycloak.loadUserProfile(); } catch { this.profile = undefined; } }
}
