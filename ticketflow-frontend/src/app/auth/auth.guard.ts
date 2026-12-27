import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  await auth.initialize();
  if (!auth.isAuthenticated) {
    // Rediriger vers Keycloak au lieu d'une page locale
    await auth.login(route.data['customerOnly'] ? state.url : undefined);
    return false;
  }
  
  if (route.data['customerOnly'] && auth.workspace !== 'CUSTOMER') {
    return router.parseUrl(auth.workspacePath);
  }
  const roles = (route.data['roles'] as string[] | undefined) ?? [];
  return auth.hasAnyRole(roles) ? true : router.createUrlTree(['/']);
};
