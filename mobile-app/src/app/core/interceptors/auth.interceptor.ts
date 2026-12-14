import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isApi = req.url.startsWith('/api');
  const resolvedUrl =
    isApi && environment.apiBaseUrl
      ? `${environment.apiBaseUrl.replace(/\/$/, '')}${req.url}`
      : req.url;

  const isAuthEndpoint =
    req.url.includes('/api/auth/login') ||
    req.url.includes('/api/auth/register') ||
    req.url.includes('/api/auth/refresh');

  const token = auth.accessToken();
  const outgoing =
    isApi && token && !isAuthEndpoint
      ? req.clone({ url: resolvedUrl, setHeaders: { Authorization: `Bearer ${token}` } })
      : resolvedUrl !== req.url
      ? req.clone({ url: resolvedUrl })
      : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && isApi && !isAuthEndpoint) {
        return auth.refreshSession().pipe(
          switchMap((refreshed) => {
            const retried = req.clone({
              url: resolvedUrl,
              setHeaders: { Authorization: `Bearer ${refreshed.accessToken}` },
            });
            return next(retried);
          }),
          catchError((refreshErr) => {
            auth.clearSession();
            return throwError(() => refreshErr);
          })
        );
      }
      return throwError(() => err);
    })
  );
};
