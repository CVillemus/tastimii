import { describe, expect, it } from 'vitest';
import { describeSignInError, toSafeRedirectPath } from './auth.model';

describe('retour après connexion', () => {
  it('revient sur la page demandée quand elle fait partie de l’app', () => {
    expect(toSafeRedirectPath('/recettes/12')).toBe('/recettes/12');
    expect(toSafeRedirectPath('/courses?vue=liste')).toBe('/courses?vue=liste');
  });

  it('refuse les adresses externes, vides ou la page de connexion', () => {
    expect(toSafeRedirectPath('https://exemple.fr')).toBe('/recettes');
    expect(toSafeRedirectPath('//exemple.fr')).toBe('/recettes');
    expect(toSafeRedirectPath('/connexion')).toBe('/recettes');
    expect(toSafeRedirectPath(null)).toBe('/recettes');
    expect(toSafeRedirectPath(undefined)).toBe('/recettes');
  });
});

describe('message de connexion refusée', () => {
  it('traduit les erreurs de Supabase', () => {
    expect(describeSignInError('Invalid login credentials')).toBe(
      'Adresse e-mail ou mot de passe incorrect.',
    );
    expect(describeSignInError('Failed to fetch')).toContain('réessayez');
  });
});
