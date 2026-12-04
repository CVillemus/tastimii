import { inject, Injectable } from '@angular/core';
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { SUPABASE_CLIENT, TastimiiSupabaseClient } from '../supabase/supabase-client';
import { SignedInUser, SingleSignOnProvider, UserProfile, UserRole } from './auth.model';

/** Appels Supabase Auth (connexion, déconnexion, session) et du profil du compte. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly supabaseClient: TastimiiSupabaseClient = inject(SUPABASE_CLIENT);

  /** Utilisateur de la session enregistrée sur cet appareil, ou `null` s'il faut se connecter. */
  async fetchSignedInUser(): Promise<SignedInUser | null> {
    const { data } = await this.supabaseClient.auth.getSession();
    return toSignedInUser(data.session?.user ?? null);
  }

  /** Prévient à chaque connexion, déconnexion ou renouvellement de session. Renvoie de quoi arrêter. */
  watchSignedInUser(onChange: (signedInUser: SignedInUser | null) => void): () => void {
    const { data } = this.supabaseClient.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) =>
        onChange(toSignedInUser(session?.user ?? null)),
    );
    return () => data.subscription.unsubscribe();
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.supabaseClient.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error !== null) {
      throw error;
    }
  }

  /**
   * Connexion SSO (Google, Microsoft…), prévue pour plus tard : le fournisseur doit d'abord être
   * activé dans Supabase (Authentication → Providers). Redirige vers le fournisseur puis revient.
   */
  async signInWithProvider(provider: SingleSignOnProvider, returnUrl: string): Promise<void> {
    const { error } = await this.supabaseClient.auth.signInWithOAuth({
      provider,
      options: { redirectTo: returnUrl },
    });
    if (error !== null) {
      throw error;
    }
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabaseClient.auth.signOut();
    if (error !== null) {
      throw error;
    }
  }

  /** Profil du compte connecté (nom affiché, rôle), ou `null` avant le script 013. */
  async fetchProfile(userId: string): Promise<UserProfile | null> {
    const { data: profileRow, error } = await this.supabaseClient
      .from('profile')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error !== null || profileRow === null) {
      return null;
    }
    return {
      id: profileRow.id,
      displayName: profileRow.display_name,
      role: profileRow.role === 'owner' ? 'owner' : ('member' satisfies UserRole),
    };
  }
}

function toSignedInUser(user: User | null): SignedInUser | null {
  return user === null ? null : { id: user.id, email: user.email ?? '' };
}
