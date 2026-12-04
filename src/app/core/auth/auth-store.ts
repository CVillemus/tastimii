import {
  computed,
  inject,
  Injectable,
  Injector,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import type { AuthApi } from './auth-api';
import { SignedInUser } from './auth.model';

/**
 * Qui est connecté sur cet appareil. `undefined` tant que la session enregistrée n'a pas été lue
 * (au démarrage), puis l'utilisateur ou `null`. Supabase garde la session dans le navigateur et la
 * renouvelle tout seul : on reste connecté d'une visite à l'autre.
 *
 * Utilisé dès le démarrage (gardes, en-tête) : l'API, et la librairie Supabase derrière, est
 * chargée à la demande, pour ne pas alourdir le tout premier fichier téléchargé.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly injector: Injector = inject(Injector);

  private readonly signedInUserState: WritableSignal<SignedInUser | null | undefined> =
    signal(undefined);
  readonly signedInUser: Signal<SignedInUser | null | undefined> =
    this.signedInUserState.asReadonly();
  readonly isSignedIn: Signal<boolean> = computed(
    () => this.signedInUserState() !== null && this.signedInUserState() !== undefined,
  );

  private readonly authApi: Promise<AuthApi> = import('./auth-api').then((module) =>
    this.injector.get(module.AuthApi),
  );
  private readonly sessionRead: Promise<void> = this.readSessionAndWatchChanges();

  /** Attend la lecture de la session enregistrée (pour les gardes de navigation). */
  async whenSessionRead(): Promise<void> {
    await this.sessionRead;
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const authApi = await this.authApi;
    await authApi.signInWithPassword(email, password);
    this.signedInUserState.set(await authApi.fetchSignedInUser());
  }

  async signOut(): Promise<void> {
    await (await this.authApi).signOut();
    this.signedInUserState.set(null);
  }

  private async readSessionAndWatchChanges(): Promise<void> {
    try {
      const authApi = await this.authApi;
      this.signedInUserState.set(await authApi.fetchSignedInUser());
      authApi.watchSignedInUser((signedInUser: SignedInUser | null) =>
        this.signedInUserState.set(signedInUser),
      );
    } catch {
      // Librairie impossible à charger (hors ligne) : on considère qu'il faut se connecter.
      this.signedInUserState.set(null);
    }
  }
}
