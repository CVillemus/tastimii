import { Ingredient, IngredientType } from '../ingredients/ingredient.model';
import { RecipeTag } from '../tags/tag.model';

/** Une recette telle que le tableau de bord la voit : de quoi la classer et la décrire. */
export type DashboardRecipe = {
  id: string;
  title: string;
  baseServings: number;
  preparationMinutes: number | null;
  cookingMinutes: number | null;
  photoUrl: string | null;
  /** Origine saisie (« Livre Daily-cieux p. 70 », lien…). Vide = non renseignée. */
  origin: string;
  /** Date d'ajout (ISO). */
  createdAt: string;
  tags: RecipeTag[];
  /** Ingrédients de la recette (un même ingrédient n'apparaît qu'une fois). */
  ingredientIds: string[];
};

/** Une ligne de l'historique « Cuisinée ». */
export type DashboardCooking = {
  recipeId: string;
  servings: number;
  /** Date (ISO). */
  cookedAt: string;
};

/** Un « Courses faites » : les recettes au menu et les articles hors recettes achetés. */
export type DashboardShoppingTrip = {
  /** Date (ISO). */
  finishedAt: string;
  recipeIds: string[];
  extraItemNames: string[];
};

/** Tout ce que la page charge, en une fois (la base reste petite : deux utilisateurs). */
export type DashboardData = {
  recipes: DashboardRecipe[];
  cookings: DashboardCooking[];
  shoppingTrips: DashboardShoppingTrip[];
  ingredients: Ingredient[];
  ingredientTypes: IngredientType[];
};

/** Période choisie en haut de la page. */
export type DashboardPeriod = 'mois' | 'annee' | 'toujours';

export type DashboardPeriodOption = {
  period: DashboardPeriod;
  label: string;
};

export const DASHBOARD_PERIOD_OPTIONS: readonly DashboardPeriodOption[] = [
  { period: 'mois', label: 'Ce mois' },
  { period: 'annee', label: 'Cette année' },
  { period: 'toujours', label: 'Depuis toujours' },
];

/** Les grands chiffres en tête de page. */
export type DashboardHeadline = {
  recipeCount: number;
  cookedDishCount: number;
  servedServingCount: number;
  ingredientCount: number;
};

/** Une recette du classement : combien de fois et quand pour la dernière fois. */
export type RecipeRanking = {
  recipe: DashboardRecipe;
  count: number;
  /** Date (ISO) de la dernière fois. */
  lastAt: string;
};

/** Un record du carnet : la recette et la valeur affichée (« 15 min », « 16 ingrédients »). */
export type RecipeRecord = {
  label: string;
  recipe: DashboardRecipe;
  valueLabel: string;
};

/** Une barre du graphique du rythme (une semaine, un mois). */
export type RhythmBar = {
  label: string;
  count: number;
  isCurrent: boolean;
};

export type DashboardRhythm = {
  bars: RhythmBar[];
  /** « dimanche », ou `null` s'il n'y a pas assez de plats pour en dire quelque chose. */
  favoriteWeekday: string | null;
  /** Plus longue suite de semaines avec au moins un plat cuisiné. */
  longestWeekStreak: number;
  sentence: string | null;
};

/** Un tag ou un rayon, avec sa part (en %, arrondie). */
export type ShareOfTotal = {
  label: string;
  count: number;
  percent: number;
};

export type DashboardTastes = {
  /** `true` : calculé sur les plats cuisinés de la période ; `false` : sur tout le carnet. */
  isBasedOnCookings: boolean;
  dishTypes: ShareOfTotal[];
  cravings: ShareOfTotal[];
  starIngredient: { name: string; recipeCount: number } | null;
  topAisle: ShareOfTotal | null;
  profileSentence: string | null;
};

export type RecipeSource = {
  label: string;
  recipeCount: number;
};

export type DashboardNotebook = {
  /** Recettes ajoutées par mois, sur les 6 derniers mois. */
  additionBars: RhythmBar[];
  addedInPeriodCount: number;
  sources: RecipeSource[];
  photoCount: number;
  withoutPhotoCount: number;
  withoutDurationCount: number;
};

/** Une recette pas cuisinée depuis longtemps. */
export type ForgottenRecipe = {
  recipe: DashboardRecipe;
  lastCookedAt: string;
  daysSinceLastCooking: number;
};

export type DashboardForgotten = {
  neverCookedRecipes: DashboardRecipe[];
  longAgoRecipes: ForgottenRecipe[];
};

export type DashboardShopping = {
  tripCount: number;
  menuRecipeCount: number;
  topMenuRecipes: RecipeRanking[];
  /** Recettes mises au menu et cuisinées ensuite (en %), ou `null` sans recette au menu. */
  cookedAfterMenuPercent: number | null;
  topExtraItems: { name: string; count: number }[];
};

export type DashboardStats = {
  headline: DashboardHeadline;
  podium: RecipeRanking[];
  signatureSentence: string | null;
  records: RecipeRecord[];
  rhythm: DashboardRhythm;
  tastes: DashboardTastes;
  notebook: DashboardNotebook;
  forgotten: DashboardForgotten;
  shopping: DashboardShopping;
};
