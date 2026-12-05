import { Routes } from '@angular/router';
import { signedInGuard, signedOutGuard } from './core/auth/auth-guards';
import { kitchenNotEmptyGuard } from './core/kitchen/kitchen-not-empty-guard';

const signedInRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recettes' },
  {
    path: 'recettes',
    title: 'Recettes · Tastimii',
    loadComponent: () =>
      import('./features/recipes/recipe-list-page/recipe-list-page').then(
        (module) => module.RecipeListPage,
      ),
  },
  {
    path: 'recettes/nouvelle',
    title: 'Nouvelle recette · Tastimii',
    loadComponent: () =>
      import('./features/recipes/recipe-form-page/recipe-form-page').then(
        (module) => module.RecipeFormPage,
      ),
  },
  {
    path: 'recettes/:recipeId',
    title: 'Recette · Tastimii',
    loadComponent: () =>
      import('./features/recipes/recipe-detail-page/recipe-detail-page').then(
        (module) => module.RecipeDetailPage,
      ),
  },
  {
    path: 'recettes/:recipeId/modifier',
    title: 'Modifier la recette · Tastimii',
    loadComponent: () =>
      import('./features/recipes/recipe-form-page/recipe-form-page').then(
        (module) => module.RecipeFormPage,
      ),
  },
  {
    path: 'courses',
    title: 'Courses · Tastimii',
    loadComponent: () =>
      import('./features/shopping-list/shopping-list-page/shopping-list-page').then(
        (module) => module.ShoppingListPage,
      ),
  },
  {
    path: 'cuisine',
    title: 'Cuisine · Tastimii',
    canActivate: [kitchenNotEmptyGuard],
    loadComponent: () =>
      import('./features/kitchen/kitchen-page/kitchen-page').then((module) => module.KitchenPage),
  },
  {
    path: 'ingredients',
    title: 'Ingrédients · Tastimii',
    loadComponent: () =>
      import('./features/ingredients/ingredients-page/ingredients-page').then(
        (module) => module.IngredientsPage,
      ),
  },
  {
    path: 'tableau-de-bord',
    title: 'Tableau de bord · Tastimii',
    loadComponent: () =>
      import('./features/dashboard/dashboard-page/dashboard-page').then(
        (module) => module.DashboardPage,
      ),
  },
  { path: '**', redirectTo: 'recettes' },
];

/**
 * La page de connexion est la seule accessible sans compte ; toutes les autres passent par
 * `signedInGuard` (retour sur la page demandée après la connexion).
 */
export const routes: Routes = [
  {
    path: 'connexion',
    title: 'Connexion · Tastimii',
    canActivate: [signedOutGuard],
    loadComponent: () =>
      import('./features/auth/sign-in-page/sign-in-page').then((module) => module.SignInPage),
  },
  { path: '', canActivateChild: [signedInGuard], children: signedInRoutes },
];
