import { DOCUMENT } from '@angular/common';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

function isPublicCatalogGet(method: string, pathname: string): boolean {
  if (method.toUpperCase() !== 'GET') return false;
  return (
    pathname === '/api/v1/events' ||
    /^\/api\/v1\/events\/\d+$/.test(pathname) ||
    pathname === '/api/v1/categories' ||
    pathname === '/api/v1/venues' ||
    /^\/api\/v1\/pro\/reviews\/event\/\d+$/.test(pathname)
  );
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const base = new URL(inject(DOCUMENT).baseURI);
  const target = new URL(request.url, base);
  const gatewayOrigin = new URL(environment.apiUrl || base.origin, base).origin;
  if (
    !target.pathname.startsWith('/api/') ||
    (target.origin !== base.origin && target.origin !== gatewayOrigin) ||
    isPublicCatalogGet(request.method, target.pathname)
  ) {
    return next(request);
  }
  return from(auth.updateToken()).pipe(
    switchMap(token => next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request))
  );
};
