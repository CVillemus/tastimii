/** L'utilisateur connecté (compte Supabase Auth). */
export type SignedInUser = {
  id: string;
  email: string;
};

/** Profil d'un compte (table `profile`) : nom affiché et rôle. Base des futurs profils multiples. */
export type UserProfile = {
  id: string;
  displayName: string;
  role: UserRole;
};

/** owner = propriétaire de l'app (premier compte), member = autre membre. */
export type UserRole = 'owner' | 'member';

/**
 * Fournisseurs SSO prévus (Supabase Auth les gère nativement). Pas encore proposés à l'écran :
 * il suffira de les activer dans Supabase et d'ajouter un bouton qui appelle
 * `AuthApi.signInWithProvider()`.
 */
export type SingleSignOnProvider = 'google' | 'azure';

export const SIGN_IN_PATH: string = '/connexion';
export const DEFAULT_SIGNED_IN_PATH: string = '/recettes';

/**
 * Page où revenir après la connexion. Seules les adresses internes de l'app sont acceptées
 * (« /recettes/12 ») : pas d'adresse externe (« //site.com », « https://… ») ni la page de
 * connexion elle-même.
 */
export function toSafeRedirectPath(requestedPath: string | null | undefined): string {
  if (
    requestedPath === null ||
    requestedPath === undefined ||
    !requestedPath.startsWith('/') ||
    requestedPath.startsWith('//') ||
    requestedPath.startsWith(SIGN_IN_PATH)
  ) {
    return DEFAULT_SIGNED_IN_PATH;
  }
  return requestedPath;
}

/** Message lisible pour une connexion refusée. */
export function describeSignInError(errorMessage: string): string {
  if (/invalid login credentials/i.test(errorMessage)) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (/email not confirmed/i.test(errorMessage)) {
    return "Cette adresse e-mail n'est pas encore confirmée.";
  }
  return 'La connexion a échoué. Vérifiez la connexion internet et réessayez.';
}
