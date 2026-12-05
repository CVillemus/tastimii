import { IngredientType } from '../ingredients/ingredient.model';
import { RecipeDraftIngredientLine } from '../recipes/recipe.model';

/** Recette mise au menu des courses, avec le nombre de parts voulu. */
export type ShoppingListMenuRecipe = {
  menuEntryId: string;
  recipeId: string;
  recipeTitle: string;
  baseServings: number;
  wantedServings: number;
  ingredientLines: RecipeDraftIngredientLine[];
};

/** Une entrée du menu des courses, sans le détail de la recette (pour la liste des recettes). */
export type MenuEntry = {
  menuEntryId: string;
  recipeId: string;
  wantedServings: number;
};

/**
 * Une recette au menu, vue depuis sa vignette : total des parts (si elle a été ajoutée plusieurs
 * fois) et la dernière entrée, celle que le compteur « − 4 parts + » modifie.
 */
export type RecipeMenuStatus = {
  recipeId: string;
  totalServings: number;
  lastMenuEntry: MenuEntry;
};

/** Ce que fait « − » ou « + » sur le compteur d'une vignette. */
export type MenuServingsChange =
  | { kind: 'changeServings'; menuEntryId: string; wantedServings: number }
  | { kind: 'removeFromMenu'; menuEntryId: string };

/** Une ligne à acheter : un ingrédient dans une unité, toutes recettes confondues. */
export type ShoppingListLine = {
  lineKey: string;
  ingredientName: string;
  quantity: number | null;
  unit: string;
  isChecked: boolean;
  /**
   * Ingrédient « souvent à la maison » ajouté depuis « À vérifier avant de partir » : la clé qui
   * permet de l'y renvoyer. `null` pour un ingrédient ordinaire.
   */
  addedFromAtHomeKey: string | null;
  /** Article hors recettes (« Autre chose à acheter ») : son id, pour le retirer. `null` sinon. */
  extraItemId: string | null;
  /** Quantité en texte libre d'un article (« 2 paquets ») ; vide pour une ligne de recette. */
  freeQuantity: string;
};

/** Un rayon du magasin (le type des ingrédients) et ses lignes. */
export type ShoppingListAisle = {
  ingredientTypeId: string;
  aisleName: string;
  /** Emoji du type (🥩…), vide s'il n'y en a pas. */
  aisleEmoji: string;
  lines: ShoppingListLine[];
};

/** Ce qu'une recette du menu demande d'un ingrédient « souvent à la maison ». */
export type AtHomeCheckNeed = {
  recipeTitle: string;
  quantity: number | null;
  unit: string;
};

/**
 * Ingrédient « souvent à la maison » à vérifier avant de partir (« Beurre : 250 g pour le gâteau »).
 * « Ajouter » le déplace dans son rayon de la liste (on enregistre `toBuyKey`) : il quitte alors
 * ce bloc.
 */
export type AtHomeCheckItem = {
  ingredientId: string;
  ingredientName: string;
  toBuyKey: string;
  needs: AtHomeCheckNeed[];
};

/**
 * Article hors recettes (café, liquide vaisselle…), rangé dans un rayon. Il reste connu après les
 * courses (`isOnList` à faux) pour être reproposé avec son rayon.
 */
export type ShoppingExtraItem = {
  id: string;
  name: string;
  /** Rayon (type d'ingrédient) ; `null` = Autres. */
  typeId: string | null;
  freeQuantity: string;
  isOnList: boolean;
};

/** Ce que propose le champ « Autre chose à acheter » pendant la frappe, avec son rayon. */
export type ShoppingExtraItemSuggestion = {
  name: string;
  typeId: string | null;
};

/** Ce qu'on saisit pour ajouter un article à la liste. */
export type NewShoppingExtraItem = {
  name: string;
  typeId: string | null;
  freeQuantity: string;
};

/** Tout ce que la page des courses affiche. */
export type ShoppingList = {
  menuRecipes: ShoppingListMenuRecipe[];
  itemsToCheckAtHome: AtHomeCheckItem[];
  aisles: ShoppingListAisle[];
  /** Tous les articles connus, sur la liste ou non (pour les suggestions). */
  extraItems: ShoppingExtraItem[];
  /** Rayons proposés pour un article. */
  ingredientTypes: IngredientType[];
  /** Ingrédients des recettes, proposés aussi comme articles (avec leur rayon). */
  extraItemSuggestions: ShoppingExtraItemSuggestion[];
};
