import { compareByFrenchName } from '../ingredients/ingredient-types';
import { Ingredient } from '../ingredients/ingredient.model';
import { ShoppingExtraItem, ShoppingExtraItemSuggestion } from './shopping-list.model';

/**
 * Clé enregistrée quand un article hors recettes est coché. Elle vit dans la même table que les
 * autres lignes cochées, sans risque de collision (préfixe).
 */
export function buildExtraItemLineKey(extraItemId: string): string {
  return `article|${extraItemId}`;
}

/** « Café », « café » et « Café » sont le même article. */
export function normalizeExtraItemName(extraItemName: string): string {
  return extraItemName.trim().toLocaleLowerCase('fr');
}

/** L'article déjà connu sous ce nom (sans tenir compte des majuscules), s'il existe. */
export function findExtraItemByName(
  extraItems: readonly ShoppingExtraItem[],
  extraItemName: string,
): ShoppingExtraItem | undefined {
  const normalizedName: string = normalizeExtraItemName(extraItemName);
  return extraItems.find(
    (extraItem: ShoppingExtraItem) => normalizeExtraItemName(extraItem.name) === normalizedName,
  );
}

/**
 * Suggestions du champ « Autre chose à acheter » : les articles déjà achetés (avec le rayon choisi
 * la dernière fois), puis les ingrédients des recettes (avec leur type). Un nom n'apparaît qu'une
 * fois, l'article l'emporte sur l'ingrédient. Triées par nom.
 */
export function buildExtraItemSuggestions(
  extraItems: readonly ShoppingExtraItem[],
  ingredients: readonly Ingredient[],
): ShoppingExtraItemSuggestion[] {
  const suggestionsByName: Map<string, ShoppingExtraItemSuggestion> = new Map();
  for (const extraItem of extraItems) {
    suggestionsByName.set(normalizeExtraItemName(extraItem.name), {
      name: extraItem.name.trim(),
      typeId: extraItem.typeId,
    });
  }
  for (const ingredient of ingredients) {
    const normalizedName: string = normalizeExtraItemName(ingredient.name);
    if (!suggestionsByName.has(normalizedName)) {
      suggestionsByName.set(normalizedName, {
        name: ingredient.name.trim(),
        typeId: ingredient.typeId,
      });
    }
  }
  return [...suggestionsByName.values()].sort(compareByFrenchName);
}

/** La suggestion qui porte exactement ce nom (sans tenir compte des majuscules), s'il y en a une. */
export function findExtraItemSuggestionByName(
  extraItemSuggestions: readonly ShoppingExtraItemSuggestion[],
  extraItemName: string,
): ShoppingExtraItemSuggestion | undefined {
  const normalizedName: string = normalizeExtraItemName(extraItemName);
  return extraItemSuggestions.find(
    (suggestion: ShoppingExtraItemSuggestion) =>
      normalizeExtraItemName(suggestion.name) === normalizedName,
  );
}
