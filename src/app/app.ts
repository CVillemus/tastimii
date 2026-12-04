import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from './core/auth/auth-store';
import { SIGN_IN_PATH } from './core/auth/auth.model';
import { KitchenStore } from './core/kitchen/kitchen-store';

/** Coquille de l'application : en-tête avec la navigation (en bas de l'écran sur mobile), page courante. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  /** L'onglet Cuisine n'apparaît que s'il y a des recettes à cuisiner. */
  protected readonly kitchenStore: KitchenStore = inject(KitchenStore);
  /** La navigation n'apparaît qu'une fois connecté. */
  protected readonly authStore: AuthStore = inject(AuthStore);
  private readonly router: Router = inject(Router);

  constructor() {
    // Les données ne sont lisibles qu'une fois connecté : compter la cuisine à chaque connexion.
    effect(() => {
      if (this.authStore.isSignedIn()) {
        void this.kitchenStore.refreshKitchenRecipeCount();
      }
    });
  }

  protected async signOut(): Promise<void> {
    await this.authStore.signOut();
    await this.router.navigateByUrl(SIGN_IN_PATH);
  }
}
