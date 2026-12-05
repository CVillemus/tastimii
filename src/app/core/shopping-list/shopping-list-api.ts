import { inject, Injectable } from '@angular/core';
import { IngredientsApi } from '../ingredients/ingredients-api';
import {
  RecipeIngredientRow,
  RecipeRow,
  ShoppingExtraItemRow,
  ShoppingListCheckedLineRow,
  ShoppingListRecipeRow,
} from '../supabase/database.types';
import { SUPABASE_CLIENT, TastimiiSupabaseClient } from '../supabase/supabase-client';
import { buildItemsToCheckAtHome, buildShoppingListAisles } from './build-shopping-list-aisles';
import { buildExtraItemLineKey, buildExtraItemSuggestions } from './shopping-extra-items';
import {
  MenuEntry,
  NewShoppingExtraItem,
  ShoppingExtraItem,
  ShoppingList,
  ShoppingListMenuRecipe,
} from './shopping-list.model';

function toShoppingExtraItem(extraItemRow: ShoppingExtraItemRow): ShoppingExtraItem {
  return {
    id: extraItemRow.id,
    name: extraItemRow.name,
    typeId: extraItemRow.family_id ?? null,
    freeQuantity: extraItemRow.quantity ?? '',
    isOnList: extraItemRow.is_on_list === true,
  };
}

function toMenuEntry(menuEntryRow: ShoppingListRecipeRow): MenuEntry {
  return {
    menuEntryId: menuEntryRow.id,
    recipeId: menuEntryRow.recipe_id,
    wantedServings: menuEntryRow.servings,
  };
}

/** Appels Supabase de la liste de courses (une seule liste, partagée à deux). */
@Injectable({ providedIn: 'root' })
export class ShoppingListApi {
  private readonly supabaseClient: TastimiiSupabaseClient = inject(SUPABASE_CLIENT);
  private readonly ingredientsApi: IngredientsApi = inject(IngredientsApi);

  async fetchShoppingList(): Promise<ShoppingList> {
    const [menuEntriesResponse, checkedLinesResponse, extraItemsResponse, ingredientCatalog] =
      await Promise.all([
        this.supabaseClient.from('shopping_list_recipe').select('*').order('added_at'),
        this.supabaseClient.from('shopping_list_checked_line').select('*'),
        this.supabaseClient.from('shopping_extra_item').select('*').order('name'),
        this.ingredientsApi.fetchIngredientCatalog(),
      ]);
    if (menuEntriesResponse.error !== null) {
      throw menuEntriesResponse.error;
    }
    if (checkedLinesResponse.error !== null) {
      throw checkedLinesResponse.error;
    }

    // Avant le script 015, la table n'existe pas : la liste s'affiche sans articles.
    const extraItems: ShoppingExtraItem[] =
      extraItemsResponse.error === null ? extraItemsResponse.data.map(toShoppingExtraItem) : [];
    const menuRecipes: ShoppingListMenuRecipe[] = await this.fetchMenuRecipes(
      menuEntriesResponse.data,
    );
    const checkedLineKeys: Set<string> = new Set(
      checkedLinesResponse.data.map(
        (checkedLineRow: ShoppingListCheckedLineRow) => checkedLineRow.line_key,
      ),
    );
    return {
      menuRecipes,
      itemsToCheckAtHome: buildItemsToCheckAtHome(menuRecipes, ingredientCatalog, checkedLineKeys),
      aisles: buildShoppingListAisles(menuRecipes, ingredientCatalog, checkedLineKeys, extraItems),
      extraItems,
      ingredientTypes: ingredientCatalog.types,
      extraItemSuggestions: buildExtraItemSuggestions(extraItems, ingredientCatalog.ingredients),
    };
  }

  /** Les entrées du menu seules (recette + parts), pour la liste des recettes. */
  async fetchMenuEntries(): Promise<MenuEntry[]> {
    const { data: menuEntryRows, error } = await this.supabaseClient
      .from('shopping_list_recipe')
      .select('*')
      .order('added_at');
    if (error !== null) {
      throw error;
    }
    return menuEntryRows.map(toMenuEntry);
  }

  async addRecipeToShoppingList(recipeId: string, wantedServings: number): Promise<MenuEntry> {
    const { data: createdMenuEntryRow, error } = await this.supabaseClient
      .from('shopping_list_recipe')
      .insert({ recipe_id: recipeId, servings: wantedServings })
      .select()
      .single();
    if (error !== null) {
      throw error;
    }
    return toMenuEntry(createdMenuEntryRow);
  }

  async changeMenuRecipeServings(menuEntryId: string, wantedServings: number): Promise<void> {
    const { error } = await this.supabaseClient
      .from('shopping_list_recipe')
      .update({ servings: wantedServings })
      .eq('id', menuEntryId);
    if (error !== null) {
      throw error;
    }
  }

  async removeRecipeFromShoppingList(menuEntryId: string): Promise<void> {
    const { error } = await this.supabaseClient
      .from('shopping_list_recipe')
      .delete()
      .eq('id', menuEntryId);
    if (error !== null) {
      throw error;
    }
  }

  async checkShoppingListLine(lineKey: string): Promise<void> {
    const { error } = await this.supabaseClient
      .from('shopping_list_checked_line')
      .upsert({ line_key: lineKey });
    if (error !== null) {
      throw error;
    }
  }

  async uncheckShoppingListLine(lineKey: string): Promise<void> {
    const { error } = await this.supabaseClient
      .from('shopping_list_checked_line')
      .delete()
      .eq('line_key', lineKey);
    if (error !== null) {
      throw error;
    }
  }

  /**
   * « Autre chose à acheter » : met l'article sur la liste. Un article déjà connu sous ce nom
   * (`knownExtraItem`) est repris, avec le rayon et la quantité saisis cette fois.
   */
  async addExtraItemToShoppingList(
    newExtraItem: NewShoppingExtraItem,
    knownExtraItem: ShoppingExtraItem | undefined,
  ): Promise<void> {
    const extraItemValues: Pick<
      ShoppingExtraItemRow,
      'name' | 'family_id' | 'quantity' | 'is_on_list' | 'added_at'
    > = {
      name: newExtraItem.name.trim(),
      family_id: newExtraItem.typeId,
      quantity: newExtraItem.freeQuantity.trim(),
      is_on_list: true,
      added_at: new Date().toISOString(),
    };
    const { error } =
      knownExtraItem === undefined
        ? await this.supabaseClient.from('shopping_extra_item').insert(extraItemValues)
        : await this.supabaseClient
            .from('shopping_extra_item')
            .update(extraItemValues)
            .eq('id', knownExtraItem.id);
    if (error !== null) {
      throw error;
    }
  }

  /** L'article quitte la liste (décoché) ; il reste proposé pour la prochaine fois. */
  async removeExtraItemFromShoppingList(extraItemId: string): Promise<void> {
    const [extraItemUpdate, checkedLineDeletion] = await Promise.all([
      this.supabaseClient
        .from('shopping_extra_item')
        .update({ is_on_list: false, quantity: '' })
        .eq('id', extraItemId),
      this.supabaseClient
        .from('shopping_list_checked_line')
        .delete()
        .eq('line_key', buildExtraItemLineKey(extraItemId)),
    ]);
    if (extraItemUpdate.error !== null) {
      throw extraItemUpdate.error;
    }
    if (checkedLineDeletion.error !== null) {
      throw checkedLineDeletion.error;
    }
  }

  /** Vide toute la liste : recettes au menu, articles et lignes cochées. */
  async clearShoppingList(): Promise<void> {
    // Supabase refuse un `delete()` sans filtre : ces filtres sont toujours vrais.
    const [menuDeletion, checkedLinesDeletion] = await Promise.all([
      this.supabaseClient.from('shopping_list_recipe').delete().not('id', 'is', null),
      this.supabaseClient.from('shopping_list_checked_line').delete().not('line_key', 'is', null),
      // Erreur ignorée : avant le script 015, la table n'existe pas.
      this.supabaseClient
        .from('shopping_extra_item')
        .update({ is_on_list: false, quantity: '' })
        .eq('is_on_list', true),
    ]);
    if (menuDeletion.error !== null) {
      throw menuDeletion.error;
    }
    if (checkedLinesDeletion.error !== null) {
      throw checkedLinesDeletion.error;
    }
  }

  private async fetchMenuRecipes(
    menuEntryRows: ShoppingListRecipeRow[],
  ): Promise<ShoppingListMenuRecipe[]> {
    if (menuEntryRows.length === 0) {
      return [];
    }
    const recipeIds: string[] = [
      ...new Set(
        menuEntryRows.map((menuEntryRow: ShoppingListRecipeRow) => menuEntryRow.recipe_id),
      ),
    ];
    const [recipesResponse, recipeIngredientsResponse] = await Promise.all([
      this.supabaseClient.from('recipe').select('*').in('id', recipeIds),
      this.supabaseClient.from('recipe_ingredient').select('*').in('recipe_id', recipeIds),
    ]);
    if (recipesResponse.error !== null) {
      throw recipesResponse.error;
    }
    if (recipeIngredientsResponse.error !== null) {
      throw recipeIngredientsResponse.error;
    }
    const recipesById: Map<string, RecipeRow> = new Map(
      recipesResponse.data.map((recipeRow: RecipeRow) => [recipeRow.id, recipeRow]),
    );

    return menuEntryRows.flatMap(
      (menuEntryRow: ShoppingListRecipeRow): ShoppingListMenuRecipe[] => {
        const recipeRow: RecipeRow | undefined = recipesById.get(menuEntryRow.recipe_id);
        if (recipeRow === undefined) {
          return [];
        }
        return [
          {
            menuEntryId: menuEntryRow.id,
            recipeId: recipeRow.id,
            recipeTitle: recipeRow.title,
            baseServings: recipeRow.base_servings,
            wantedServings: menuEntryRow.servings,
            ingredientLines: recipeIngredientsResponse.data
              .filter(
                (recipeIngredientRow: RecipeIngredientRow) =>
                  recipeIngredientRow.recipe_id === recipeRow.id,
              )
              .map((recipeIngredientRow: RecipeIngredientRow) => ({
                ingredientId: recipeIngredientRow.ingredient_id,
                quantity: recipeIngredientRow.quantity,
                unit: recipeIngredientRow.unit,
              })),
          },
        ];
      },
    );
  }
}
