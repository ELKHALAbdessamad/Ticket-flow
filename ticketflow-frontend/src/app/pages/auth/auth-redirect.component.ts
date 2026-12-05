import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../auth/auth.service';

@Component({
  standalone: true,
  template: '<main class="container" aria-live="polite"><p>Ouverture de l’espace sécurisé TicketFlow…</p></main>'
})
export class AuthRedirectComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);

  ngOnInit(): void {
    const mode = this.route.snapshot.data['authMode'];
    const redirect = mode === 'signup' ? this.auth.register() : this.auth.login();
    void redirect.catch(error => console.warn('Redirection Keycloak interrompue.', error));
  }
}
