import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  InputSignal,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { FieldTree, form, FormField, required, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { AuthStore } from '../../../core/auth/auth-store';
import { describeSignInError, toSafeRedirectPath } from '../../../core/auth/auth.model';

type SignInFormModel = {
  email: string;
  password: string;
};

/** Connexion à l'app (e-mail et mot de passe), puis retour sur la page demandée. */
@Component({
  selector: 'app-sign-in-page',
  imports: [FormField],
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly authStore: AuthStore = inject(AuthStore);
  private readonly router: Router = inject(Router);

  /** Vient de l'URL `?redirection=/recettes/12` (posé par la garde de navigation). */
  readonly redirection: InputSignal<string | undefined> = input<string | undefined>();

  private readonly signInFormModel: WritableSignal<SignInFormModel> = signal({
    email: '',
    password: '',
  });
  protected readonly signInForm: FieldTree<SignInFormModel> = form(
    this.signInFormModel,
    (signInPath) => {
      required(signInPath.email, { message: 'Indiquez votre adresse e-mail.' });
      required(signInPath.password, { message: 'Indiquez votre mot de passe.' });
    },
  );

  private readonly errorMessageState: WritableSignal<string | null> = signal(null);
  protected readonly errorMessage: Signal<string | null> = this.errorMessageState.asReadonly();

  protected async submitSignInForm(submitEvent: Event): Promise<void> {
    submitEvent.preventDefault();
    await submit(this.signInForm, async () => {
      this.errorMessageState.set(null);
      const { email, password }: SignInFormModel = this.signInFormModel();
      try {
        await this.authStore.signInWithPassword(email, password);
        await this.router.navigateByUrl(toSafeRedirectPath(this.redirection()));
      } catch (signInError: unknown) {
        this.errorMessageState.set(
          describeSignInError(signInError instanceof Error ? signInError.message : ''),
        );
      }
      return undefined;
    });
  }
}
