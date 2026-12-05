import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import Keycloak, { KeycloakInstance, KeycloakProfile } from 'keycloak-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak: KeycloakInstance = new Keycloak(environment.keycloak);
  private readonly authenticatedSubject = new BehaviorSubject<boolean>(false);
  readonly authenticated$ = this.authenticatedSubject.asObservable();
  private initialized = false;
  private profile?: KeycloakProfile;

  get isAuthenticated(): boolean { return this.authenticatedSubject.value; }
  get token(): string | undefined { return this.keycloak.token; }
  get username(): string { return this.profile?.username ?? this.keycloak.tokenParsed?.['preferred_username'] ?? ''; }
  get email(): string { return this.profile?.['email'] as string ?? this.keycloak.tokenParsed?.['email'] ?? this.username; }
  get firstName(): string { return this.profile?.['firstName'] as string ?? this.keycloak.tokenParsed?.['given_name'] ?? this.username; }
  get lastName(): string { return this.profile?.['lastName'] as string ?? this.keycloak.tokenParsed?.['family_name'] ?? ''; }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const authenticated = await Promise.race([
        this.keycloak.init({ onLoad: 'check-sso', pkceMethod: 'S256', silentCheckSsoRedirectUri: `${window.location.origin}/assets/silent-check-sso.html`, checkLoginIframe: false }),
        new Promise<boolean>(resolve => window.setTimeout(() => resolve(false), 5000))
      ]);
      this.authenticatedSubject.next(authenticated);
      if (authenticated) await this.loadProfile();
    } catch (error) {
      console.warn('Keycloak est indisponible; le catalogue public reste accessible.', error);
      this.authenticatedSubject.next(false);
    }
  }

  async login(): Promise<void> { await this.keycloak.login({ redirectUri: `${window.location.origin}/compte` }); }
  async register(): Promise<void> { await this.keycloak.register({ redirectUri: `${window.location.origin}/compte` }); }
  async loginWithGoogle(): Promise<void> { await this.keycloak.login({ idpHint: 'google', prompt: 'select_account', redirectUri: `${window.location.origin}/compte` }); }
  async loginWithApple(): Promise<void> { await this.keycloak.login({ idpHint: 'apple', redirectUri: `${window.location.origin}/compte` }); }
  async logout(): Promise<void> { await this.keycloak.logout({ redirectUri: window.location.origin }); this.authenticatedSubject.next(false); this.profile = undefined; }

  async updateToken(): Promise<string | undefined> {
    if (!this.isAuthenticated) return undefined;
    try { await this.keycloak.updateToken(30); return this.keycloak.token; }
    catch (error) { console.warn('Le jeton Keycloak n’a pas pu être renouvelé.', error); this.authenticatedSubject.next(false); return undefined; }
  }

  hasRole(role: string): boolean { return (this.keycloak.tokenParsed?.['realm_access']?.['roles'] as string[] | undefined)?.includes(role) ?? false; }
  hasAnyRole(roles: string[]): boolean { return roles.length === 0 || roles.some(role => this.hasRole(role)); }
  private async loadProfile(): Promise<void> { try { this.profile = await this.keycloak.loadUserProfile(); } catch { this.profile = undefined; } }
}
