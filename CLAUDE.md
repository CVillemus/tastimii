# CLAUDE.md

## Projet

Tastimii : le carnet de recettes de Corentin et Marine, utilisé sur leurs téléphones.

- **Recettes** : titre, nombre de parts de base, durée, photo (bucket Storage public `recipe-photos`, réduite à 1600 px avant l'envoi), « Astuces et variantes » en texte riche (colonne `description`, en tête de recette, éditeur Tiptap, stockée en HTML ; se modifie seulement dans le formulaire), origine (`recipe.origin`, texte libre : lien, livre, personne ; une adresse web devient un lien), ingrédients (quantité + unité), étapes avec un titre facultatif et un texte riche (`recipe.preparation_steps`, jsonb). Une nouvelle recette démarre avec 4 étapes proposées (`STARTER_RECIPE_STEPS` : Le calme avant la tempête, Le coup de feu, Lâcher prise, Le bouquet final), avec une légende dans le formulaire tant que le nom est gardé ; modifiables, supprimables, réordonnables par glisser-déposer.
- **Tags** : rangés en trois catégories (`tag.category`, `TAG_CATEGORIES` dans `core/tags/tag.model.ts`) : type de plat (plusieurs par recette), saison (Été, Hiver : au plus une, aucune = toute l'année) et envie (plusieurs). Gérés sur la page `/tags` (renommer, changer de catégorie, supprimer, ajouter) ou créés depuis le formulaire avec leur catégorie. Filtres de la liste (`filterByTagSelection`) : un des types choisis, la saison choisie plus toute l'année, toutes les envies choisies.
- **Ingrédients** : chacun a directement un **type** (Cuisses de poulet → Viande), sans sous-types. Le type est le **rayon** de la liste de courses. En base, un type est une ligne de `ingredient_family` (l'ingrédient pointe dessus par `family_id`) ; dans le code, on parle de `IngredientType` / `typeId`. Chaque type a un emoji à part (`ingredient_family.emoji`, affiché devant le nom avec `formatIngredientTypeLabel`) ; ne jamais mettre l'emoji dans le nom (le tri se fait sur le nom).
- **Unités** : poids et volumes stockés dans la plus petite unité (g, mL), affichés dans la plus lisible (`toReadableQuantity` : 1500 g → 1,5 kg, 250 mL → 25 cL, 1000 mL → 1 L). Cuillères abrégées : cs, cc. Les anciennes écritures (ml, c. à soupe…) sont affichées sous leur forme abrégée (`formatUnit`). Dans le formulaire, « nb » = unité vide avec quantité (4 diots), « Aucune unité » = unité vide sans quantité (au goût).
- **Liste de courses** : on met des recettes au menu avec un nombre de parts, depuis la fiche recette ou directement depuis la vignette de la liste des recettes (bouton panier, puis compteur « − N parts + » ; calcul dans `core/shopping-list/recipe-menu-status.ts`). Les quantités sont recalculées (`parts voulues ÷ parts de base`), additionnées par ingrédient et par unité, puis rangées par rayon, avec des cases à cocher enregistrées en base.
- **Souvent à la maison** (`ingredient.is_usually_at_home`) : ces ingrédients (sel, beurre, bouillon…) ne vont pas d'office dans la liste mais dans « À vérifier avant de partir », avec la quantité par recette. Cochés « à acheter » (clé `a-acheter|<ingredient_id>` dans `shopping_list_checked_line`), ils rejoignent leur rayon.
- **Connexion obligatoire** (Supabase Auth, e-mail + mot de passe) : un seul compte partagé, créé à la main dans Supabase (inscriptions désactivées, pas de page d'inscription). Toutes les pages passent par `signedInGuard` (retour sur la page demandée via `?redirection=`), sauf `/connexion`. `AuthStore` charge `AuthApi` à la demande (ne pas l'importer directement : Supabase alourdirait le premier fichier). RLS : tout est permis au rôle `authenticated`, rien à `anon` (script 014) ; seule `keep_awake()` reste appelable sans compte. Prévu pour la suite : table `profile` (créée à l'inscription, rôle `owner` | `member`, `AuthApi.fetchProfile`) et SSO (`AuthApi.signInWithProvider` : Google, Microsoft), pas encore affichés.
- **Autre chose à acheter** (`shopping_extra_item`, script 015) : articles hors recettes (café, liquide vaisselle…), ajoutés depuis la page Courses (`ShoppingExtraItemForm`, sous le menu), avec une quantité en texte libre et un rayon (`family_id` → `ingredient_family`, `null` = Autres). Un article garde sa ligne quand il quitte la liste (`is_on_list = false`) : il est reproposé avec son rayon (suggestions : articles connus puis ingrédients, `buildExtraItemSuggestions`). Case cochée : clé `article|<id>` dans `shopping_list_checked_line`. Rayons non alimentaires ajoutés : Boissons, Entretien, Hygiène.
- **Cuisine** : « Courses faites » (page Courses) fait passer les recettes du menu en cuisine (`kitchen_recipe`), retire de la liste les articles cochés (les autres restent) et décoche tout, en une fonction SQL (`finish_shopping`). « Vider la liste » retire aussi tous les articles. En cuisine, « Cuisinée » ajoute une ligne à l'historique `recipe_cooking` (nombre de fois cuisinée = nombre de lignes) via `mark_kitchen_recipe_cooked` ; « Retirer » la retire sans la compter. L'onglet Cuisine est toujours affiché, mais grisé et non cliquable quand la cuisine est vide ; la page n'est alors pas accessible (`KitchenStore`, `kitchenNotEmptyGuard`).
- **Pas de temps réel** : la liste se recharge à chaque ouverture de la page Courses.

## Données réelles

Depuis le 11/11/2026, Corentin et Marine saisissent leurs vraies recettes. Tout changement de schéma passe par un nouveau script `supabase/migrations/00N_*.sql` qui **reprend les données existantes**. De préférence, ajouter sans supprimer (la version en ligne continue de marcher), et nettoyer les anciennes colonnes dans un script suivant. Pendant les tests, ne créer et ne supprimer que des recettes préfixées `TEST`.

**Créer ou compléter une recette** (par exemple depuis une photo de livre) : skill `ajouter-recettes` (script qui crée ingrédients, recette et tags), et suivre `docs/saisie-recettes.md` (étapes en puces à l'infinitif, sans point final ni parenthèses, ingrédients existants réutilisés, origine « Livre <titre> p. <page> »…). Enrichir ce guide quand Corentin ou Marine corrigent une recette.

**Développer une fonctionnalité** : skill `developper-tastimii` (déroulé de la synchro à la mise en ligne, migrations, vérifications, pièges déjà rencontrés).

À supprimer dans un prochain script de nettoyage :

- l'ancienne colonne `recipe.steps` (text[]), plus utilisée depuis le script 003 ;
- la colonne `ingredient_family.parent_family_id` (toujours `null` depuis le script 005) et sa contrainte `ingredient_family_sans_parent`.

## Stack

- Angular 22, zoneless, composants standalone, signals, Signal Forms, `resource()`, nouveau control flow.
- `@angular/cdk` pour le glisser-déposer (ordre des ingrédients et des étapes dans le formulaire, au doigt comme à la souris).
- Supabase (offre gratuite) : Postgres + API générée. Schéma et règles RLS dans `supabase/migrations/`.
  Les types de la base sont écrits à la main dans `core/supabase/database.types.ts` (des `type`, pas des `interface`).
- GitHub Pages, déployé par `.github/workflows/deploy-github-pages.yml` à chaque push sur `main`.
- `.github/workflows/keep-supabase-awake.yml` lit la base tous les 3 jours pour que Supabase ne mette pas le projet en pause.

## Conventions obligatoires

- **Tout typer** : jamais de `any`. Exposer `Signal<T>` en lecture seule, garder `WritableSignal<T>` privé.
- **OnPush partout**, **pas de `ngOnInit`** (`effect()`, `computed()`, `linkedSignal()`, `afterNextRender()`).
- **Templates séparés** : toujours `templateUrl` + fichier `.html`.
- **Nommage métier** : `addRecipeToShoppingList()` pas `add()`, `menuRecipe` pas `item`.
- **Appels Supabase** isolés dans les classes `*Api` de `core/`, une méthode nommée par appel.
- **Logique pure** (calcul des courses, regroupement par type, quantités) dans des fonctions testées, hors des composants.
- **Lisibilité** : `recipes.length > 0` plutôt que `!recipes.length`.
- **Template d'une resource** : `hasValue()` → `error()` → sinon chargement.
- **Lazy loading** : chaque page passe par `loadComponent`.
- **Couleurs** uniquement via les variables CSS de `src/styles.css`. Thème clair uniquement, pas de thème sombre.
- **Design** : inspiré des sites de cuisine (fond blanc cassé, cartes blanches à ombre douce, photos, peu de bordures). Pensé pour desktop, compacté pour mobile : les styles de base sont ceux du mobile, `@media (min-width: 48rem)` pour le desktop. Tailles de texte via `--font-size-*`.
- **Esprit éditorial** (magazine de cuisine, marché local) :
  - surtitres de section en petites capitales espacées (`.section-title`, `.surtitle`), titres de page et de carte en Fraunces ;
  - chiffres des quantités et des parts en Fraunces (`.figures`), numéros d'étapes en grand Fraunces italique ;
  - ornement `.ornament` (✦ entre deux filets) pour séparer de grandes parties ;
  - icônes au trait fin ; pas d'imagerie « grande surface » (caddie) : le sac de courses est un cabas en toile ;
  - arrondis uniquement via `--radius-small`, `--radius-control`, `--radius-card`, `--radius-pill` (50 % pour les ronds) ;
  - micro-animations partagées (`pop-in`, `slide-in`, `toque-wiggle` dans `styles.css`), toujours coupées si l'utilisateur réduit les animations.
- **Desktop ≠ mobile agrandi** : sur desktop, les pages utilisent la largeur (`.page-columns` + `.page-columns__sidebar` collante, grilles de cartes) au lieu d'une colonne étroite.
- **Tailles en rem** (16 px = 1rem, la racine garde la taille du navigateur). Seules les bordures et contours d'1–2 px restent en px.
- **Typographie** : titres en Fraunces (`--font-title`), texte en Atkinson Hyperlegible (`--font-body`), corps à 0.9375rem sur mobile et 1.0625rem sur desktop, champs à 1rem minimum (sinon iOS zoome).

## Arborescence

```
src/app/
  core/
    supabase/       client et types de la base
    ingredients/    types d'ingrédients, ingrédients, regroupement par type
    recipes/        recettes, commentaires, calcul des quantités
    shopping-list/  liste de courses et son calcul par rayon
    dashboard/      données et calculs des stats du tableau de bord
  features/
    recipes/        liste, détail, formulaire (création + modification)
    shopping-list/  page des courses
    ingredients/    gestion des types et des ingrédients
    tags/           gestion des tags et de leurs catégories
    dashboard/      tableau de bord (stats)
  shared/
    rich-text-editor/  éditeur de texte riche (Tiptap), compatible `[formField]`
    rich-text/         liens cliquables à l'affichage (`linkifyRichText`)
```

## Git

**Journal des changements** : `CHANGELOG.md` est tenu à jour à chaque changement visible (ajout, changement, correction, script Supabase). Les lignes vont dans « À venir » pendant le travail ; à la mise en ligne sur `main`, « À venir » devient une section datée (JJ/MM/AAAA), dans le même commit. Écrire pour Corentin et Marine (ce qu'on voit dans l'app), pas pour le code.

Les idées pour la suite de l'app sont dans `docs/idees.md` : une idée nouvelle va dans « À faire », une idée faite passe dans « Déjà fait » avec sa date.

Le projet est modifié depuis deux PC, parfois en même temps : au début de chaque session, suivre la skill `synchro-pc` (`.claude/skills/synchro-pc/SKILL.md`) : fetch/pull, puis les actions laissées par l'autre PC. Refaire un fetch/pull avant chaque commit et chaque push.

Conventional Commits en français, minuscules, sans point final (< 72 caractères). Les hooks Husky lancent Prettier, `tsc` et commitlint.

## Commandes

```bash
npm start                  # http://localhost:4200
npm test                   # Vitest en mode watch
npm run test:ci            # Vitest une seule fois
npm run build:github-pages # build avec le base-href du repo
```
