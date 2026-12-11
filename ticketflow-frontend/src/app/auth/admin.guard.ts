import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    await auth.login();
    return false;
  }

  // Explicitly verify ADMIN role from JWT
  if (!auth.hasRole('ADMIN')) {
    console.warn('Access denied: ADMIN role required');
    return router.createUrlTree(['/']);
  }

  return true;
};
