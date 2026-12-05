/**
 * Types de la base Supabase, écrits à la main d'après supabase/migrations/001_schema_tastimii.sql.
 * Ce sont des `type` et non des `interface` : supabase-js l'exige, sinon le client est typé en `never`.
 * Une faute de nom de colonne ne compile donc pas.
 */
/** Un type d'ingrédient (Viande, Crèmerie…), qui est aussi un rayon de la liste de courses. */
export type IngredientFamilyRow = {
  id: string;
  name: string;
  /** Emoji affiché devant le nom (🥩, 🧀…). Vide = '' (script 009). */
  emoji: string;
  /** Ancien parent des sous-familles : toujours `null` depuis le script 005. Ne plus l'utiliser. */
  parent_family_id: string | null;
  created_at: string;
};

export type IngredientRow = {
  id: string;
  name: string;
  /** Type de l'ingrédient (ligne de `ingredient_family`). */
  family_id: string;
  default_unit: string;
  /** Souvent à la maison (script 006). */
  is_usually_at_home: boolean;
  created_at: string;
};

/** Une étape telle que stockée dans `recipe.preparation_steps` (jsonb). */
export type RecipePreparationStepJson = {
  title: string;
  content_html: string;
};

export type RecipeRow = {
  id: string;
  title: string;
  base_servings: number;
  /** Durée de préparation (avant le script 012 : durée totale). */
  preparation_minutes: number | null;
  /** Durée de cuisson (script 012). */
  cooking_minutes: number | null;
  /** Ancienne colonne des étapes (texte simple), remplacée par `preparation_steps`. Ne plus l'utiliser. */
  steps: string[];
  preparation_steps: RecipePreparationStepJson[];
  /** Chemin de la photo dans le bucket Storage `recipe-photos`, ou `null` sans photo. */
  photo_path: string | null;
  /** Texte riche (HTML de l'éditeur) : astuces et variantes. Vide = ''. */
  description: string;
  /** Origine : lien web, livre, personne… Vide = '' (script 008). */
  origin: string;
  created_at: string;
  updated_at: string;
};

export type RecipeIngredientRow = {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity: number | null;
  unit: string;
  position: number;
};

export type TagRow = {
  id: string;
  name: string;
  /** 'type_de_plat', 'saison' ou 'envie' (script 011). */
  category: string;
  created_at: string;
};

export type RecipeTagRow = {
  recipe_id: string;
  tag_id: string;
};

/** Recette dont les courses sont faites, en attente d'être cuisinée (script 010). */
export type KitchenRecipeRow = {
  id: string;
  recipe_id: string;
  servings: number;
  added_at: string;
};

/** Historique : une ligne chaque fois qu'une recette est cuisinée (script 010). */
export type RecipeCookingRow = {
  id: string;
  recipe_id: string;
  servings: number;
  cooked_at: string;
};

export type ShoppingListRecipeRow = {
  id: string;
  recipe_id: string;
  servings: number;
  added_at: string;
};

export type ShoppingListCheckedLineRow = {
  line_key: string;
  checked_at: string;
};

/** Article hors recettes (café, liquide vaisselle…), gardé après les courses pour être reproposé (script 015). */
export type ShoppingExtraItemRow = {
  id: string;
  name: string;
  /** Rayon (ligne de `ingredient_family`) ; `null` = Autres. */
  family_id: string | null;
  /** Quantité en texte libre (« 2 paquets ») ; vide = ''. */
  quantity: string;
  is_on_list: boolean;
  added_at: string;
};

/** Historique : une ligne à chaque « Courses faites » (script 016). */
export type ShoppingTripRow = {
  id: string;
  finished_at: string;
};

/** Historique : une recette au menu lors d'un « Courses faites » (script 016). */
export type ShoppingTripRecipeRow = {
  id: string;
  shopping_trip_id: string;
  recipe_id: string;
  servings: number;
};

/** Historique : un article hors recettes coché lors d'un « Courses faites » (script 016). */
export type ShoppingTripExtraItemRow = {
  id: string;
  shopping_trip_id: string;
  /** `null` si l'article a été supprimé depuis ; le nom reste. */
  extra_item_id: string | null;
  name: string;
};

/** Profil d'un compte Supabase Auth (script 013) : nom affiché et rôle (owner, member). */
export type ProfileRow = {
  id: string;
  display_name: string;
  role: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profile: {
        Row: ProfileRow;
        Insert: Pick<ProfileRow, 'id'> & Partial<ProfileRow>;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      ingredient_family: {
        Row: IngredientFamilyRow;
        Insert: Pick<IngredientFamilyRow, 'name'> & Partial<IngredientFamilyRow>;
        Update: Partial<IngredientFamilyRow>;
        Relationships: [];
      };
      ingredient: {
        Row: IngredientRow;
        Insert: Pick<IngredientRow, 'name' | 'family_id'> & Partial<IngredientRow>;
        Update: Partial<IngredientRow>;
        Relationships: [];
      };
      recipe: {
        Row: RecipeRow;
        Insert: Pick<RecipeRow, 'title' | 'base_servings'> & Partial<RecipeRow>;
        Update: Partial<RecipeRow>;
        Relationships: [];
      };
      recipe_ingredient: {
        Row: RecipeIngredientRow;
        Insert: Pick<RecipeIngredientRow, 'recipe_id' | 'ingredient_id' | 'position'> &
          Partial<RecipeIngredientRow>;
        Update: Partial<RecipeIngredientRow>;
        Relationships: [];
      };
      tag: {
        Row: TagRow;
        Insert: Pick<TagRow, 'name'> & Partial<TagRow>;
        Update: Partial<TagRow>;
        Relationships: [];
      };
      recipe_tag: {
        Row: RecipeTagRow;
        Insert: RecipeTagRow;
        Update: Partial<RecipeTagRow>;
        Relationships: [];
      };
      shopping_list_recipe: {
        Row: ShoppingListRecipeRow;
        Insert: Pick<ShoppingListRecipeRow, 'recipe_id' | 'servings'> &
          Partial<ShoppingListRecipeRow>;
        Update: Partial<ShoppingListRecipeRow>;
        Relationships: [];
      };
      kitchen_recipe: {
        Row: KitchenRecipeRow;
        Insert: Pick<KitchenRecipeRow, 'recipe_id' | 'servings'> & Partial<KitchenRecipeRow>;
        Update: Partial<KitchenRecipeRow>;
        Relationships: [];
      };
      recipe_cooking: {
        Row: RecipeCookingRow;
        Insert: Pick<RecipeCookingRow, 'recipe_id' | 'servings'> & Partial<RecipeCookingRow>;
        Update: Partial<RecipeCookingRow>;
        Relationships: [];
      };
      shopping_list_checked_line: {
        Row: ShoppingListCheckedLineRow;
        Insert: Pick<ShoppingListCheckedLineRow, 'line_key'> & Partial<ShoppingListCheckedLineRow>;
        Update: Partial<ShoppingListCheckedLineRow>;
        Relationships: [];
      };
      shopping_extra_item: {
        Row: ShoppingExtraItemRow;
        Insert: Pick<ShoppingExtraItemRow, 'name'> & Partial<ShoppingExtraItemRow>;
        Update: Partial<ShoppingExtraItemRow>;
        Relationships: [];
      };
      shopping_trip: {
        Row: ShoppingTripRow;
        Insert: Partial<ShoppingTripRow>;
        Update: Partial<ShoppingTripRow>;
        Relationships: [];
      };
      shopping_trip_recipe: {
        Row: ShoppingTripRecipeRow;
        Insert: Pick<ShoppingTripRecipeRow, 'shopping_trip_id' | 'recipe_id' | 'servings'> &
          Partial<ShoppingTripRecipeRow>;
        Update: Partial<ShoppingTripRecipeRow>;
        Relationships: [];
      };
      shopping_trip_extra_item: {
        Row: ShoppingTripExtraItemRow;
        Insert: Pick<ShoppingTripExtraItemRow, 'shopping_trip_id' | 'name'> &
          Partial<ShoppingTripExtraItemRow>;
        Update: Partial<ShoppingTripExtraItemRow>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      /** « Courses faites » : le menu passe en cuisine, la liste est vidée. Renvoie le nombre de recettes. */
      finish_shopping: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      /** « Cuisinée » : ajoute la recette à l'historique et la retire de la cuisine. */
      mark_kitchen_recipe_cooked: {
        Args: { kitchen_recipe_id: string };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
