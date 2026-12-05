import { describe, expect, it } from 'vitest';
import { Ingredient, IngredientCatalog } from '../ingredients/ingredient.model';
import { buildShoppingListAisles } from './build-shopping-list-aisles';
import {
  buildExtraItemLineKey,
  buildExtraItemSuggestions,
  findExtraItemByName,
  findExtraItemSuggestionByName,
} from './shopping-extra-items';
import { ShoppingExtraItem, ShoppingListAisle } from './shopping-list.model';

const coffee: ShoppingExtraItem = {
  id: 'cafe',
  name: 'Café',
  typeId: 'boissons',
  freeQuantity: '2 paquets',
  isOnList: true,
};

const dishSoap: ShoppingExtraItem = {
  id: 'liquide-vaisselle',
  name: 'Liquide vaisselle',
  typeId: 'entretien',
  freeQuantity: '',
  isOnList: false,
};

const milk: Ingredient = {
  id: 'lait',
  name: 'Lait',
  typeId: 'cremerie',
  defaultUnit: 'mL',
  isUsuallyAtHome: false,
};

const catalog: IngredientCatalog = {
  types: [
    { id: 'boissons', name: 'Boissons', emoji: '☕' },
    { id: 'entretien', name: 'Entretien', emoji: '🧽' },
    { id: 'cremerie', name: 'Crèmerie', emoji: '🧀' },
  ],
  ingredients: [milk],
};

describe('articles hors recettes', () => {
  it('retrouve un article sans tenir compte des majuscules ni des espaces', () => {
    expect(findExtraItemByName([coffee, dishSoap], '  café ')).toBe(coffee);
    expect(findExtraItemByName([coffee, dishSoap], 'Thé')).toBeUndefined();
  });

  it('propose les articles connus puis les ingrédients, chacun une fois, triés', () => {
    const coffeeIngredient: Ingredient = { ...milk, id: 'cafe-moulu', name: 'café', typeId: 'x' };
    expect(buildExtraItemSuggestions([dishSoap, coffee], [milk, coffeeIngredient])).toEqual([
      { name: 'Café', typeId: 'boissons' },
      { name: 'Lait', typeId: 'cremerie' },
      { name: 'Liquide vaisselle', typeId: 'entretien' },
    ]);
  });

  it('trouve le rayon d’une suggestion tapée en entier', () => {
    const suggestions = buildExtraItemSuggestions([dishSoap], [milk]);
    expect(findExtraItemSuggestionByName(suggestions, 'liquide VAISSELLE')?.typeId).toBe(
      'entretien',
    );
    expect(findExtraItemSuggestionByName(suggestions, 'Liq')).toBeUndefined();
  });

  it('range les articles sur la liste dans leur rayon, avec leur quantité libre', () => {
    const aisles: ShoppingListAisle[] = buildShoppingListAisles(
      [],
      catalog,
      new Set([buildExtraItemLineKey('cafe')]),
      [coffee, dishSoap],
    );
    expect(aisles).toEqual([
      {
        ingredientTypeId: 'boissons',
        aisleName: 'Boissons',
        aisleEmoji: '☕',
        lines: [
          {
            lineKey: 'article|cafe',
            ingredientName: 'Café',
            quantity: null,
            unit: '',
            isChecked: true,
            addedFromAtHomeKey: null,
            extraItemId: 'cafe',
            freeQuantity: '2 paquets',
          },
        ],
      },
    ]);
  });

  it('met un article sans rayon dans « Autres »', () => {
    const aisles: ShoppingListAisle[] = buildShoppingListAisles([], catalog, new Set(), [
      { ...coffee, typeId: null },
    ]);
    expect(aisles.map((aisle: ShoppingListAisle) => aisle.aisleName)).toEqual(['Autres']);
  });
});
