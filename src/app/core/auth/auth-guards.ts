import { inject } from '@angular/core';
import { CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthStore } from './auth-store';
import { DEFAULT_SIGNED_IN_PATH, SIGN_IN_PATH } from './auth.model';

/** Pages de l'app : il faut être connecté, sinon direction la connexion (puis retour ici). */
export const signedInGuard: CanActivateFn = async (
  _route,
  state: RouterStateSnapshot,
): Promise<boolean | UrlTree> => {
  const authStore: AuthStore = inject(AuthStore);
  const router: Router = inject(Router);
  await authStore.whenSessionRead();
  if (authStore.isSignedIn()) {
    return true;
  }
  return router.createUrlTree([SIGN_IN_PATH], { queryParams: { redirection: state.url } });
};

/** Page de connexion : inutile quand on est déjà connecté. */
export const signedOutGuard: CanActivateFn = async (): Promise<boolean | UrlTree> => {
  const authStore: AuthStore = inject(AuthStore);
  const router: Router = inject(Router);
  await authStore.whenSessionRead();
  return authStore.isSignedIn() ? router.parseUrl(DEFAULT_SIGNED_IN_PATH) : true;
};
