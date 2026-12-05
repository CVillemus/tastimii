import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  ResourceRef,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { KitchenApi } from '../../../core/kitchen/kitchen-api';
import { KitchenStore } from '../../../core/kitchen/kitchen-store';
import { formatQuantityWithUnit } from '../../../core/recipes/quantity';
import {
  AtHomeCheckItem,
  AtHomeCheckNeed,
  ShoppingExtraItem,
  ShoppingList,
  ShoppingListAisle,
  ShoppingListLine,
  ShoppingListMenuRecipe,
} from '../../../core/shopping-list/shopping-list.model';
import { ShoppingListApi } from '../../../core/shopping-list/shopping-list-api';
import { ShoppingExtraItemForm } from '../shopping-extra-item-form/shopping-extra-item-form';

/** Avancement des courses : lignes cochées sur le total. */
type ShoppingProgress = {
  checkedLineCount: number;
  totalLineCount: number;
};

const MINIMUM_SERVINGS: number = 1;

/** Clé du navigateur qui retient si le bloc « À vérifier avant de partir » est replié. */
const AT_HOME_CHECK_COLLAPSED_STORAGE_KEY: string = 'tastimii.at-home-check-collapsed';

/** Lecture protégée : le stockage peut être indisponible (navigation privée…). */
function readAtHomeCheckCollapsed(): boolean {
  try {
    return localStorage.getItem(AT_HOME_CHECK_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveAtHomeCheckCollapsed(isCollapsed: boolean): void {
  try {
    localStorage.setItem(AT_HOME_CHECK_COLLAPSED_STORAGE_KEY, String(isCollapsed));
  } catch {
    // Sans stockage, le bloc se rouvrira simplement au prochain chargement.
  }
}

/** Liste de courses : recettes au menu (avec leurs parts) et ingrédients rangés par rayon. */
@Component({
  selector: 'app-shopping-list-page',
  imports: [RouterLink, ShoppingExtraItemForm],
  templateUrl: './shopping-list-page.html',
  styleUrl: './shopping-list-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingListPage {
  /** Rayons gris affichés pendant le chargement. */
  protected readonly skeletonAisles: readonly number[] = [1, 2];

  private readonly shoppingListApi: ShoppingListApi = inject(ShoppingListApi);
  private readonly kitchenApi: KitchenApi = inject(KitchenApi);
  private readonly kitchenStore: KitchenStore = inject(KitchenStore);
  private readonly router: Router = inject(Router);

  private readonly isFinishingShoppingState: WritableSignal<boolean> = signal(false);
  protected readonly isFinishingShopping: Signal<boolean> =
    this.isFinishingShoppingState.asReadonly();
  private readonly finishShoppingErrorMessageState: WritableSignal<string | null> = signal(null);
  protected readonly finishShoppingErrorMessage: Signal<string | null> =
    this.finishShoppingErrorMessageState.asReadonly();

  /** Bloc « À vérifier avant de partir » replié ; retenu sur cet appareil. */
  private readonly isAtHomeCheckCollapsedState: WritableSignal<boolean> = signal(
    readAtHomeCheckCollapsed(),
  );
  protected readonly isAtHomeCheckCollapsed: Signal<boolean> =
    this.isAtHomeCheckCollapsedState.asReadonly();

  protected readonly shoppingListResource: ResourceRef<ShoppingList | undefined> = resource({
    loader: (): Promise<ShoppingList> => this.shoppingListApi.fetchShoppingList(),
  });

  /** Au moins un article hors recettes sur la liste : la liste s'affiche même sans recette. */
  protected readonly hasExtraItemsOnList: Signal<boolean> = computed(
    () =>
      this.shoppingListResource.hasValue() &&
      this.shoppingListResource
        .value()
        .extraItems.some((extraItem: ShoppingExtraItem) => extraItem.isOnList),
  );

  /**
   * Un article vient d'être ajouté : si la page vide laisse place à la liste, le formulaire de la
   * colonne de gauche reste ouvert pour enchaîner.
   */
  private readonly hasAddedExtraItemState: WritableSignal<boolean> = signal(false);
  protected readonly hasAddedExtraItem: Signal<boolean> = this.hasAddedExtraItemState.asReadonly();

  protected readonly shoppingProgress: Signal<ShoppingProgress> = computed(() => {
    const allLines: ShoppingListLine[] = this.shoppingListResource.hasValue()
      ? this.shoppingListResource.value().aisles.flatMap((aisle: ShoppingListAisle) => aisle.lines)
      : [];
    return {
      checkedLineCount: allLines.filter((line: ShoppingListLine) => line.isChecked).length,
      totalLineCount: allLines.length,
    };
  });

  protected toggleAtHomeCheck(): void {
    const isCollapsed: boolean = !this.isAtHomeCheckCollapsedState();
    this.isAtHomeCheckCollapsedState.set(isCollapsed);
    saveAtHomeCheckCollapsed(isCollapsed);
  }

  protected readonly formatQuantityWithUnit: (quantity: number | null, unit: string) => string =
    formatQuantityWithUnit;

  /** La case change tout de suite à l'écran ; la base suit derrière. */
  protected async toggleShoppingListLine(toggledLine: ShoppingListLine): Promise<void> {
    const isNowChecked: boolean = !toggledLine.isChecked;
    this.setLineCheckedOnScreen(toggledLine.lineKey, isNowChecked);
    try {
      if (isNowChecked) {
        await this.shoppingListApi.checkShoppingListLine(toggledLine.lineKey);
      } else {
        await this.shoppingListApi.uncheckShoppingListLine(toggledLine.lineKey);
      }
    } catch {
      this.setLineCheckedOnScreen(toggledLine.lineKey, !isNowChecked);
    }
  }

  /** « Ajouter » : l'ingrédient souvent à la maison quitte « À vérifier » pour son rayon. */
  protected async addAtHomeItemToShoppingList(atHomeCheckItem: AtHomeCheckItem): Promise<void> {
    await this.shoppingListApi.checkShoppingListLine(atHomeCheckItem.toBuyKey);
    this.shoppingListResource.reload();
  }

  /** « ↩ » : l'ingrédient ajouté par erreur retourne dans « À vérifier avant de partir ». */
  protected async returnLineToAtHomeCheck(addedFromAtHomeKey: string): Promise<void> {
    await this.shoppingListApi.uncheckShoppingListLine(addedFromAtHomeKey);
    this.shoppingListResource.reload();
  }

  /** « 250 g pour Gâteau · au goût pour Lentilles saucisse ». */
  protected formatAtHomeNeeds(atHomeCheckItem: AtHomeCheckItem): string {
    return atHomeCheckItem.needs
      .map(
        (atHomeCheckNeed: AtHomeCheckNeed) =>
          `${formatQuantityWithUnit(atHomeCheckNeed.quantity, atHomeCheckNeed.unit)} pour ${atHomeCheckNeed.recipeTitle}`,
      )
      .join(' · ');
  }

  protected reloadAfterExtraItemAdded(): void {
    this.hasAddedExtraItemState.set(true);
    this.shoppingListResource.reload();
  }

  /** « × » : l'article quitte la liste ; il reste proposé la prochaine fois. */
  protected async removeExtraItemFromShoppingList(extraItemId: string): Promise<void> {
    await this.shoppingListApi.removeExtraItemFromShoppingList(extraItemId);
    this.shoppingListResource.reload();
  }

  protected async decreaseMenuRecipeServings(menuRecipe: ShoppingListMenuRecipe): Promise<void> {
    if (menuRecipe.wantedServings <= MINIMUM_SERVINGS) {
      return;
    }
    await this.shoppingListApi.changeMenuRecipeServings(
      menuRecipe.menuEntryId,
      menuRecipe.wantedServings - 1,
    );
    this.shoppingListResource.reload();
  }

  protected async increaseMenuRecipeServings(menuRecipe: ShoppingListMenuRecipe): Promise<void> {
    await this.shoppingListApi.changeMenuRecipeServings(
      menuRecipe.menuEntryId,
      menuRecipe.wantedServings + 1,
    );
    this.shoppingListResource.reload();
  }

  protected async removeRecipeFromShoppingList(menuRecipe: ShoppingListMenuRecipe): Promise<void> {
    await this.shoppingListApi.removeRecipeFromShoppingList(menuRecipe.menuEntryId);
    this.shoppingListResource.reload();
  }

  /**
   * « Courses faites » : les recettes du menu passent en cuisine (puis on ouvre la page Cuisine),
   * les articles cochés quittent la liste, ceux qui ne le sont pas restent.
   */
  protected async finishShopping(menuRecipeCount: number): Promise<void> {
    const recipeWord: string = menuRecipeCount > 1 ? 'recettes passent' : 'recette passe';
    const confirmationMessage: string =
      menuRecipeCount > 0
        ? `Courses faites ? ${menuRecipeCount} ${recipeWord} en cuisine et les articles cochés quittent la liste.`
        : 'Courses faites ? Les articles cochés quittent la liste.';
    if (!confirm(confirmationMessage)) {
      return;
    }
    this.isFinishingShoppingState.set(true);
    this.finishShoppingErrorMessageState.set(null);
    try {
      await this.kitchenApi.finishShopping();
      await this.kitchenStore.refreshKitchenRecipeCount();
      if (menuRecipeCount > 0) {
        await this.router.navigate(['/cuisine']);
      } else {
        this.shoppingListResource.reload();
      }
    } catch {
      this.finishShoppingErrorMessageState.set(
        "Les recettes n'ont pas pu passer en cuisine. Vérifiez la connexion et réessayez.",
      );
    } finally {
      this.isFinishingShoppingState.set(false);
    }
  }

  protected async clearShoppingList(): Promise<void> {
    if (!confirm('Vider toute la liste de courses ?')) {
      return;
    }
    await this.shoppingListApi.clearShoppingList();
    this.shoppingListResource.reload();
  }

  private setLineCheckedOnScreen(lineKey: string, isChecked: boolean): void {
    this.shoppingListResource.update((shoppingList: ShoppingList | undefined) =>
      shoppingList === undefined
        ? shoppingList
        : {
            ...shoppingList,
            aisles: shoppingList.aisles.map((aisle: ShoppingListAisle) => ({
              ...aisle,
              lines: aisle.lines.map((line: ShoppingListLine) =>
                line.lineKey === lineKey ? { ...line, isChecked } : line,
              ),
            })),
          },
    );
  }
}
