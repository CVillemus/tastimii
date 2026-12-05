import { inject, Injectable } from '@angular/core';
import { IngredientsApi } from '../ingredients/ingredients-api';
import { RecipeSummary } from '../recipes/recipe.model';
import { RecipesApi } from '../recipes/recipes-api';
import {
  RecipeCookingRow,
  ShoppingTripExtraItemRow,
  ShoppingTripRecipeRow,
  ShoppingTripRow,
} from '../supabase/database.types';
import { SUPABASE_CLIENT, TastimiiSupabaseClient } from '../supabase/supabase-client';
import {
  DashboardCooking,
  DashboardData,
  DashboardRecipe,
  DashboardShoppingTrip,
} from './dashboard.model';

/** Appels Supabase du tableau de bord : tout est chargé en une fois, les calculs se font ensuite. */
@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly supabaseClient: TastimiiSupabaseClient = inject(SUPABASE_CLIENT);
  private readonly recipesApi: RecipesApi = inject(RecipesApi);
  private readonly ingredientsApi: IngredientsApi = inject(IngredientsApi);

  async fetchDashboardData(): Promise<DashboardData> {
    const [recipeSummaries, recipeDetails, ingredientCatalog, cookings, shoppingTrips] =
      await Promise.all([
        this.recipesApi.fetchRecipeSummaries(),
        this.fetchRecipeOriginsAndIngredients(),
        this.ingredientsApi.fetchIngredientCatalog(),
        this.fetchCookings(),
        this.fetchShoppingTrips(),
      ]);
    return {
      recipes: recipeSummaries.map((recipeSummary: RecipeSummary): DashboardRecipe => ({
        id: recipeSummary.id,
        title: recipeSummary.title,
        baseServings: recipeSummary.baseServings,
        preparationMinutes: recipeSummary.preparationMinutes,
        cookingMinutes: recipeSummary.cookingMinutes,
        photoUrl: recipeSummary.photoUrl,
        origin: recipeDetails.originsByRecipeId.get(recipeSummary.id) ?? '',
        createdAt: recipeSummary.createdAt,
        tags: recipeSummary.tags,
        ingredientIds: [...(recipeDetails.ingredientIdsByRecipeId.get(recipeSummary.id) ?? [])],
      })),
      cookings,
      shoppingTrips,
      ingredients: ingredientCatalog.ingredients,
      ingredientTypes: ingredientCatalog.types,
    };
  }

  /** L'origine de chaque recette et ses ingrédients (sans doublon). */
  private async fetchRecipeOriginsAndIngredients(): Promise<{
    originsByRecipeId: Map<string, string>;
    ingredientIdsByRecipeId: Map<string, Set<string>>;
  }> {
    const [originsResponse, recipeIngredientsResponse] = await Promise.all([
      this.supabaseClient.from('recipe').select('id, origin'),
      this.supabaseClient.from('recipe_ingredient').select('recipe_id, ingredient_id'),
    ]);
    if (originsResponse.error !== null) {
      throw originsResponse.error;
    }
    if (recipeIngredientsResponse.error !== null) {
      throw recipeIngredientsResponse.error;
    }
    const ingredientIdsByRecipeId: Map<string, Set<string>> = new Map();
    for (const recipeIngredientRow of recipeIngredientsResponse.data) {
      const ingredientIds: Set<string> =
        ingredientIdsByRecipeId.get(recipeIngredientRow.recipe_id) ?? new Set<string>();
      ingredientIds.add(recipeIngredientRow.ingredient_id);
      ingredientIdsByRecipeId.set(recipeIngredientRow.recipe_id, ingredientIds);
    }
    return {
      originsByRecipeId: new Map(
        originsResponse.data.map((recipeRow: { id: string; origin: string }) => [
          recipeRow.id,
          recipeRow.origin ?? '',
        ]),
      ),
      ingredientIdsByRecipeId,
    };
  }

  /** L'historique « Cuisinée ». */
  private async fetchCookings(): Promise<DashboardCooking[]> {
    const { data: cookingRows, error } = await this.supabaseClient
      .from('recipe_cooking')
      .select('*')
      .order('cooked_at');
    if (error !== null) {
      throw error;
    }
    return cookingRows.map((cookingRow: RecipeCookingRow): DashboardCooking => ({
      recipeId: cookingRow.recipe_id,
      servings: cookingRow.servings,
      cookedAt: cookingRow.cooked_at,
    }));
  }

  /**
   * L'historique des courses (script 016). Avant ce script, les tables n'existent pas : la page
   * s'affiche quand même, sans les stats des courses.
   */
  private async fetchShoppingTrips(): Promise<DashboardShoppingTrip[]> {
    const [tripsResponse, tripRecipesResponse, tripExtraItemsResponse] = await Promise.all([
      this.supabaseClient.from('shopping_trip').select('*').order('finished_at'),
      this.supabaseClient.from('shopping_trip_recipe').select('*'),
      this.supabaseClient.from('shopping_trip_extra_item').select('*'),
    ]);
    if (
      tripsResponse.error !== null ||
      tripRecipesResponse.error !== null ||
      tripExtraItemsResponse.error !== null
    ) {
      return [];
    }
    return tripsResponse.data.map((tripRow: ShoppingTripRow): DashboardShoppingTrip => ({
      finishedAt: tripRow.finished_at,
      recipeIds: tripRecipesResponse.data
        .filter(
          (tripRecipeRow: ShoppingTripRecipeRow) => tripRecipeRow.shopping_trip_id === tripRow.id,
        )
        .map((tripRecipeRow: ShoppingTripRecipeRow) => tripRecipeRow.recipe_id),
      extraItemNames: tripExtraItemsResponse.data
        .filter(
          (tripExtraItemRow: ShoppingTripExtraItemRow) =>
            tripExtraItemRow.shopping_trip_id === tripRow.id,
        )
        .map((tripExtraItemRow: ShoppingTripExtraItemRow) => tripExtraItemRow.name),
    }));
  }
}
