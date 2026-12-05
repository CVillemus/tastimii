import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  InputSignal,
  output,
  OutputEmitterRef,
  Signal,
  signal,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { FieldTree, form, FormField, required, submit } from '@angular/forms/signals';
import {
  compareByFrenchName,
  formatIngredientTypeLabel,
} from '../../../core/ingredients/ingredient-types';
import { IngredientType } from '../../../core/ingredients/ingredient.model';
import {
  findExtraItemByName,
  findExtraItemSuggestionByName,
} from '../../../core/shopping-list/shopping-extra-items';
import {
  ShoppingExtraItem,
  ShoppingExtraItemSuggestion,
} from '../../../core/shopping-list/shopping-list.model';
import { ShoppingListApi } from '../../../core/shopping-list/shopping-list-api';

type ShoppingExtraItemFormModel = {
  name: string;
  /** '' = Autres (sans rayon). */
  typeId: string;
  freeQuantity: string;
};

const EMPTY_FORM_MODEL: ShoppingExtraItemFormModel = { name: '', typeId: '', freeQuantity: '' };

/**
 * « Autre chose à acheter » : un bouton qui déplie un petit formulaire (article, quantité, rayon).
 * Le nom propose les articles déjà achetés et les ingrédients ; choisir une suggestion remplit
 * son rayon. Le formulaire reste ouvert pour enchaîner les articles.
 */
@Component({
  selector: 'app-shopping-extra-item-form',
  imports: [FormField],
  templateUrl: './shopping-extra-item-form.html',
  styleUrl: './shopping-extra-item-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingExtraItemForm {
  readonly extraItems: InputSignal<readonly ShoppingExtraItem[]> = input.required();
  readonly extraItemSuggestions: InputSignal<readonly ShoppingExtraItemSuggestion[]> =
    input.required();
  readonly ingredientTypes: InputSignal<readonly IngredientType[]> = input.required();
  /** Ouvert d'emblée (par exemple sur la page vide). */
  readonly isInitiallyOpen: InputSignal<boolean> = input(false);

  /** Après chaque ajout réussi : la page recharge la liste. */
  readonly extraItemAdded: OutputEmitterRef<void> = output();

  private readonly shoppingListApi: ShoppingListApi = inject(ShoppingListApi);
  private readonly nameInput: Signal<ElementRef<HTMLInputElement> | undefined> =
    viewChild<ElementRef<HTMLInputElement>>('nameInput');

  private readonly isOpenState: WritableSignal<boolean | null> = signal(null);
  protected readonly isOpen: Signal<boolean> = computed(
    () => this.isOpenState() ?? this.isInitiallyOpen(),
  );

  private readonly errorMessageState: WritableSignal<string | null> = signal(null);
  protected readonly errorMessage: Signal<string | null> = this.errorMessageState.asReadonly();

  protected readonly sortedIngredientTypes: Signal<IngredientType[]> = computed(() =>
    [...this.ingredientTypes()].sort(compareByFrenchName),
  );
  protected readonly formatIngredientTypeLabel: (ingredientType: IngredientType) => string =
    formatIngredientTypeLabel;

  private readonly formModel: WritableSignal<ShoppingExtraItemFormModel> = signal({
    ...EMPTY_FORM_MODEL,
  });
  protected readonly extraItemForm: FieldTree<ShoppingExtraItemFormModel> = form(
    this.formModel,
    (extraItemPath) => {
      required(extraItemPath.name, { message: 'Que faut-il acheter ?' });
    },
  );

  /** Un nom connu (« Liquide vaisselle ») remplit tout seul son rayon (« Entretien »). */
  private readonly fillTypeOfKnownName = effect(() => {
    const suggestion: ShoppingExtraItemSuggestion | undefined = findExtraItemSuggestionByName(
      this.extraItemSuggestions(),
      this.extraItemForm.name().value(),
    );
    if (suggestion !== undefined) {
      this.extraItemForm.typeId().value.set(suggestion.typeId ?? '');
    }
  });

  protected toggleForm(): void {
    this.isOpenState.set(!this.isOpen());
    this.errorMessageState.set(null);
  }

  protected async submitExtraItemForm(submitEvent: Event): Promise<void> {
    submitEvent.preventDefault();
    await submit(this.extraItemForm, async () => {
      const { name, typeId, freeQuantity }: ShoppingExtraItemFormModel = this.formModel();
      this.errorMessageState.set(null);
      try {
        await this.shoppingListApi.addExtraItemToShoppingList(
          { name, typeId: typeId.length > 0 ? typeId : null, freeQuantity },
          findExtraItemByName(this.extraItems(), name),
        );
      } catch {
        this.errorMessageState.set(
          "L'article n'a pas pu être ajouté. Vérifiez la connexion et réessayez.",
        );
        return undefined;
      }
      this.extraItemForm().reset({ ...EMPTY_FORM_MODEL });
      this.extraItemAdded.emit();
      this.nameInput()?.nativeElement.focus();
      return undefined;
    });
  }
}
