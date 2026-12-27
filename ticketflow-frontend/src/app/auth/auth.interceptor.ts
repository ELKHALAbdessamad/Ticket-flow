import { DOCUMENT } from '@angular/common';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const base = new URL(inject(DOCUMENT).baseURI);
  const target = new URL(request.url, base);
  const gatewayOrigin = new URL(environment.apiUrl || base.origin, base).origin;
  if (!target.pathname.startsWith('/api/') || (target.origin !== base.origin && target.origin !== gatewayOrigin)) {
    return next(request);
  }
  return from(auth.updateToken()).pipe(switchMap(token => next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request)));
};
