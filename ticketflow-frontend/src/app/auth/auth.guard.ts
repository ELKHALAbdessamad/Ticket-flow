import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  if (!auth.isAuthenticated) {
    // Rediriger vers Keycloak au lieu d'une page locale
    await auth.login();
    return false;
  }
  
  const roles = (route.data['roles'] as string[] | undefined) ?? [];
  return auth.hasAnyRole(roles) ? true : router.createUrlTree(['/']);
};
