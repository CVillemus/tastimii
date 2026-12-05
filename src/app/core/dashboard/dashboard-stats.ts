import { Ingredient, IngredientType } from '../ingredients/ingredient.model';
import { formatPreparationTime, totalRecipeMinutes } from '../recipes/quantity';
import { parseRecipeOrigin, RecipeOrigin } from '../recipes/recipe.model';
import { RecipeTag, TagCategory } from '../tags/tag.model';
import {
  DashboardCooking,
  DashboardData,
  DashboardForgotten,
  DashboardHeadline,
  DashboardNotebook,
  DashboardPeriod,
  DashboardRecipe,
  DashboardRhythm,
  DashboardShopping,
  DashboardShoppingTrip,
  DashboardStats,
  DashboardTastes,
  ForgottenRecipe,
  RecipeRanking,
  RecipeRecord,
  RecipeSource,
  RhythmBar,
  ShareOfTotal,
} from './dashboard.model';

const MONTH_LABELS: readonly string[] = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

/** Initiales des mois, pour les graphiques de 12 barres (les abréviations ne tiennent pas). */
const MONTH_INITIALS: readonly string[] = [
  'J',
  'F',
  'M',
  'A',
  'M',
  'J',
  'J',
  'A',
  'S',
  'O',
  'N',
  'D',
];

const WEEKDAY_NAMES: readonly string[] = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];

const MILLISECONDS_PER_DAY: number = 24 * 60 * 60 * 1000;

/** Une recette est « oubliée » quand elle n'a pas été cuisinée depuis ce nombre de jours. */
export const FORGOTTEN_AFTER_DAYS: number = 60;

/** Toutes les stats du tableau de bord, pour la période choisie. `today` : la date du jour. */
export function buildDashboardStats(
  dashboardData: DashboardData,
  period: DashboardPeriod,
  today: Date,
): DashboardStats {
  const periodStart: Date | null = startOfPeriod(period, today);
  const periodCookings: DashboardCooking[] = dashboardData.cookings.filter(
    (cooking: DashboardCooking) => isInPeriod(cooking.cookedAt, periodStart),
  );
  const recipesById: Map<string, DashboardRecipe> = new Map(
    dashboardData.recipes.map((recipe: DashboardRecipe) => [recipe.id, recipe]),
  );
  const podium: RecipeRanking[] = rankRecipes(
    periodCookings.map((cooking: DashboardCooking) => ({
      recipeId: cooking.recipeId,
      at: cooking.cookedAt,
    })),
    recipesById,
  ).slice(0, 10);
  return {
    headline: buildHeadline(dashboardData.recipes, periodCookings),
    podium,
    signatureSentence: describeSignatureRecipe(podium),
    records: findRecipeRecords(dashboardData.recipes),
    rhythm: buildRhythm(periodCookings, period, today),
    tastes: buildTastes(
      dashboardData.recipes,
      periodCookings,
      dashboardData.ingredients,
      dashboardData.ingredientTypes,
    ),
    notebook: buildNotebook(dashboardData.recipes, periodStart, today),
    forgotten: findForgottenRecipes(dashboardData.recipes, dashboardData.cookings, today),
    shopping: buildShoppingStats(
      dashboardData.shoppingTrips.filter((shoppingTrip: DashboardShoppingTrip) =>
        isInPeriod(shoppingTrip.finishedAt, periodStart),
      ),
      dashboardData.cookings,
      recipesById,
    ),
  };
}

/** Début de la période (le 1er du mois, le 1er janvier), `null` pour « depuis toujours ». */
export function startOfPeriod(period: DashboardPeriod, today: Date): Date | null {
  switch (period) {
    case 'mois':
      return new Date(today.getFullYear(), today.getMonth(), 1);
    case 'annee':
      return new Date(today.getFullYear(), 0, 1);
    case 'toujours':
      return null;
  }
}

function isInPeriod(isoDate: string, periodStart: Date | null): boolean {
  return periodStart === null || new Date(isoDate).getTime() >= periodStart.getTime();
}

/** « ce mois-ci », « cette année », « depuis le début », pour les petites phrases. */
export function describePeriod(period: DashboardPeriod): string {
  switch (period) {
    case 'mois':
      return 'ce mois-ci';
    case 'annee':
      return 'cette année';
    case 'toujours':
      return 'depuis le début';
  }
}

function buildHeadline(
  recipes: DashboardRecipe[],
  periodCookings: DashboardCooking[],
): DashboardHeadline {
  const usedIngredientIds: Set<string> = new Set(
    recipes.flatMap((recipe: DashboardRecipe) => recipe.ingredientIds),
  );
  return {
    recipeCount: recipes.length,
    cookedDishCount: periodCookings.length,
    servedServingCount: periodCookings.reduce(
      (servingTotal: number, cooking: DashboardCooking) => servingTotal + cooking.servings,
      0,
    ),
    ingredientCount: usedIngredientIds.size,
  };
}

type RecipeEvent = { recipeId: string; at: string };

/**
 * Classement des recettes par nombre d'événements (plats cuisinés, mises au menu) : la plus
 * fréquente d'abord, puis la plus récente, puis par titre. Les recettes supprimées sont ignorées.
 */
export function rankRecipes(
  recipeEvents: RecipeEvent[],
  recipesById: Map<string, DashboardRecipe>,
): RecipeRanking[] {
  const rankingsByRecipeId: Map<string, RecipeRanking> = new Map();
  for (const recipeEvent of recipeEvents) {
    const recipe: DashboardRecipe | undefined = recipesById.get(recipeEvent.recipeId);
    if (recipe === undefined) {
      continue;
    }
    const ranking: RecipeRanking | undefined = rankingsByRecipeId.get(recipe.id);
    if (ranking === undefined) {
      rankingsByRecipeId.set(recipe.id, { recipe, count: 1, lastAt: recipeEvent.at });
    } else {
      ranking.count += 1;
      if (new Date(recipeEvent.at).getTime() > new Date(ranking.lastAt).getTime()) {
        ranking.lastAt = recipeEvent.at;
      }
    }
  }
  return [...rankingsByRecipeId.values()].sort(
    (firstRanking: RecipeRanking, secondRanking: RecipeRanking) =>
      secondRanking.count - firstRanking.count ||
      new Date(secondRanking.lastAt).getTime() - new Date(firstRanking.lastAt).getTime() ||
      firstRanking.recipe.title.localeCompare(secondRanking.recipe.title, 'fr'),
  );
}

/** La petite phrase sous le podium. */
export function describeSignatureRecipe(podium: RecipeRanking[]): string | null {
  if (podium.length === 0) {
    return null;
  }
  const [firstRanking, secondRanking] = podium;
  if (secondRanking !== undefined && secondRanking.count === firstRanking.count) {
    return firstRanking.count === 1
      ? `${podium.length} recettes cuisinées une fois chacune : le podium reste ouvert.`
      : `Ex æquo en tête : ${firstRanking.recipe.title} et ${secondRanking.recipe.title}, ${firstRanking.count} fois chacune.`;
  }
  return firstRanking.count === 1
    ? `${firstRanking.recipe.title} ouvre le bal.`
    : `${firstRanking.recipe.title}, ${firstRanking.count} fois : votre plat signature.`;
}

type TimedRecipe = { recipe: DashboardRecipe; minutes: number };

function titleOfRecipe(recipe: DashboardRecipe): string {
  return recipe.title;
}

/** Les records du carnet : la plus rapide, la plus longue, la plus fournie, la plus généreuse. */
export function findRecipeRecords(recipes: DashboardRecipe[]): RecipeRecord[] {
  const recipeRecords: RecipeRecord[] = [];
  const timedRecipes: TimedRecipe[] = recipes.flatMap((recipe: DashboardRecipe): TimedRecipe[] => {
    const minutes: number | null = totalRecipeMinutes(
      recipe.preparationMinutes,
      recipe.cookingMinutes,
    );
    return minutes === null || minutes <= 0 ? [] : [{ recipe, minutes }];
  });
  const fastestRecipe: TimedRecipe | null = findBest(
    timedRecipes,
    (timedRecipe: TimedRecipe) => -timedRecipe.minutes,
    (timedRecipe: TimedRecipe) => timedRecipe.recipe.title,
  );
  const longestRecipe: TimedRecipe | null = findBest(
    timedRecipes,
    (timedRecipe: TimedRecipe) => timedRecipe.minutes,
    (timedRecipe: TimedRecipe) => timedRecipe.recipe.title,
  );
  if (fastestRecipe !== null) {
    recipeRecords.push({
      label: 'La plus rapide',
      recipe: fastestRecipe.recipe,
      valueLabel: formatPreparationTime(fastestRecipe.minutes),
    });
  }
  if (longestRecipe !== null && longestRecipe.recipe.id !== fastestRecipe?.recipe.id) {
    recipeRecords.push({
      label: 'La plus patiente',
      recipe: longestRecipe.recipe,
      valueLabel: formatPreparationTime(longestRecipe.minutes),
    });
  }
  const fullestRecipe: DashboardRecipe | null = findBest(
    recipes.filter((recipe: DashboardRecipe) => recipe.ingredientIds.length > 0),
    (recipe: DashboardRecipe) => recipe.ingredientIds.length,
    titleOfRecipe,
  );
  if (fullestRecipe !== null) {
    recipeRecords.push({
      label: 'La plus fournie',
      recipe: fullestRecipe,
      valueLabel: `${fullestRecipe.ingredientIds.length} ingrédients`,
    });
  }
  const mostGenerousRecipe: DashboardRecipe | null = findBest(
    recipes,
    (recipe: DashboardRecipe) => recipe.baseServings,
    titleOfRecipe,
  );
  if (mostGenerousRecipe !== null) {
    recipeRecords.push({
      label: 'La plus généreuse',
      recipe: mostGenerousRecipe,
      valueLabel: `${mostGenerousRecipe.baseServings} parts`,
    });
  }
  return recipeRecords;
}

/** L'élément au plus grand score ; à égalité, le premier par titre de recette. */
function findBest<T>(
  candidates: T[],
  score: (candidate: T) => number,
  titleOf: (candidate: T) => string,
): T | null {
  let best: T | null = null;
  for (const candidate of candidates) {
    if (
      best === null ||
      score(candidate) > score(best) ||
      (score(candidate) === score(best) &&
        titleOf(candidate).localeCompare(titleOf(best), 'fr') < 0)
    ) {
      best = candidate;
    }
  }
  return best;
}

/** Plats cuisinés au fil du temps, jour préféré et plus longue série de semaines. */
export function buildRhythm(
  periodCookings: DashboardCooking[],
  period: DashboardPeriod,
  today: Date,
): DashboardRhythm {
  const cookingDates: Date[] = periodCookings.map(
    (cooking: DashboardCooking) => new Date(cooking.cookedAt),
  );
  const favoriteWeekday: string | null = findFavoriteWeekday(cookingDates);
  const longestWeekStreak: number = countLongestWeekStreak(cookingDates);
  const sentenceParts: string[] = [];
  if (favoriteWeekday !== null) {
    sentenceParts.push(`Le ${favoriteWeekday}, c'est cuisine.`);
  }
  if (longestWeekStreak >= 2) {
    sentenceParts.push(`${longestWeekStreak} semaines d'affilée aux fourneaux.`);
  }
  if (sentenceParts.length === 0 && cookingDates.length > 0) {
    sentenceParts.push(
      `${cookingDates.length} ${cookingDates.length === 1 ? 'plat cuisiné' : 'plats cuisinés'} ${describePeriod(period)}.`,
    );
  }
  return {
    bars: buildRhythmBars(cookingDates, period, today),
    favoriteWeekday,
    longestWeekStreak,
    sentence: sentenceParts.length > 0 ? sentenceParts.join(' ') : null,
  };
}

/** Le jour de la semaine le plus fréquent, s'il revient au moins deux fois et sans égalité. */
export function findFavoriteWeekday(cookingDates: Date[]): string | null {
  const countsByWeekday: number[] = WEEKDAY_NAMES.map(() => 0);
  for (const cookingDate of cookingDates) {
    countsByWeekday[cookingDate.getDay()] += 1;
  }
  const bestCount: number = Math.max(...countsByWeekday);
  const bestWeekdays: number[] = countsByWeekday.flatMap((count: number, weekday: number) =>
    count === bestCount ? [weekday] : [],
  );
  return bestCount >= 2 && bestWeekdays.length === 1 ? WEEKDAY_NAMES[bestWeekdays[0]] : null;
}

/** Plus longue suite de semaines (du lundi au dimanche) avec au moins un plat cuisiné. */
export function countLongestWeekStreak(cookingDates: Date[]): number {
  const weekStartDays: number[] = [
    ...new Set(cookingDates.map((cookingDate: Date) => toDayNumber(startOfWeek(cookingDate)))),
  ].sort((first: number, second: number) => first - second);
  let longestStreak: number = 0;
  let currentStreak: number = 0;
  weekStartDays.forEach((weekStartDay: number, index: number) => {
    currentStreak =
      index > 0 && weekStartDay - weekStartDays[index - 1] === 7 ? currentStreak + 1 : 1;
    longestStreak = Math.max(longestStreak, currentStreak);
  });
  return longestStreak;
}

function startOfWeek(date: Date): Date {
  const daysSinceMonday: number = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
}

/** Numéro du jour (sans les heures), insensible aux changements d'heure. */
function toDayNumber(date: Date): number {
  return Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MILLISECONDS_PER_DAY,
  );
}

/**
 * Les barres du rythme : par semaine pour le mois, par mois pour l'année, et sur les 12 derniers
 * mois pour « depuis toujours ».
 */
export function buildRhythmBars(
  cookingDates: Date[],
  period: DashboardPeriod,
  today: Date,
): RhythmBar[] {
  if (period === 'mois') {
    const daysInMonth: number = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const weekCount: number = Math.ceil(daysInMonth / 7);
    const todayWeekIndex: number = Math.floor((today.getDate() - 1) / 7);
    return Array.from({ length: weekCount }, (_: unknown, weekIndex: number) => ({
      label: `${weekIndex * 7 + 1}–${Math.min(weekIndex * 7 + 7, daysInMonth)}`,
      count: cookingDates.filter(
        (cookingDate: Date) => Math.floor((cookingDate.getDate() - 1) / 7) === weekIndex,
      ).length,
      isCurrent: weekIndex === todayWeekIndex,
    }));
  }
  const firstMonth: Date =
    period === 'annee'
      ? new Date(today.getFullYear(), 0, 1)
      : new Date(today.getFullYear(), today.getMonth() - 11, 1);
  return countByMonth(cookingDates, firstMonth, 12, today, MONTH_INITIALS);
}

function countByMonth(
  dates: Date[],
  firstMonth: Date,
  monthCount: number,
  today: Date,
  monthLabels: readonly string[] = MONTH_LABELS,
): RhythmBar[] {
  return Array.from({ length: monthCount }, (_: unknown, monthIndex: number) => {
    const month: Date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + monthIndex, 1);
    return {
      label: monthLabels[month.getMonth()],
      count: dates.filter(
        (date: Date) =>
          date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth(),
      ).length,
      isCurrent:
        month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth(),
    };
  });
}

/**
 * Vos goûts : types de plat et envies des plats cuisinés de la période (ou de tout le carnet s'il
 * n'y a encore rien de cuisiné), ingrédient star et rayon roi du carnet.
 * Les ingrédients « souvent à la maison » (sel, huile…) ne comptent pas : ils gagneraient toujours.
 */
export function buildTastes(
  recipes: DashboardRecipe[],
  periodCookings: DashboardCooking[],
  ingredients: Ingredient[],
  ingredientTypes: IngredientType[],
): DashboardTastes {
  const recipesById: Map<string, DashboardRecipe> = new Map(
    recipes.map((recipe: DashboardRecipe) => [recipe.id, recipe]),
  );
  const cookedRecipes: DashboardRecipe[] = periodCookings.flatMap(
    (cooking: DashboardCooking) => recipesById.get(cooking.recipeId) ?? [],
  );
  const isBasedOnCookings: boolean = cookedRecipes.length > 0;
  const weightedRecipes: DashboardRecipe[] = isBasedOnCookings ? cookedRecipes : recipes;
  const dishTypes: ShareOfTotal[] = shareTagsOfCategory(weightedRecipes, 'type_de_plat');
  const cravings: ShareOfTotal[] = shareTagsOfCategory(weightedRecipes, 'envie');
  const seasons: ShareOfTotal[] = shareTagsOfCategory(weightedRecipes, 'saison');

  const ingredientsById: Map<string, Ingredient> = new Map(
    ingredients.map((ingredient: Ingredient) => [ingredient.id, ingredient]),
  );
  const shoppedIngredients: Ingredient[] = recipes.flatMap((recipe: DashboardRecipe) =>
    recipe.ingredientIds.flatMap((ingredientId: string) => {
      const ingredient: Ingredient | undefined = ingredientsById.get(ingredientId);
      return ingredient === undefined || ingredient.isUsuallyAtHome ? [] : [ingredient];
    }),
  );
  const ingredientShares: ShareOfTotal[] = shareOfTotal(
    shoppedIngredients.map((ingredient: Ingredient) => ingredient.name),
    shoppedIngredients.length,
  );
  const typeNamesById: Map<string, string> = new Map(
    ingredientTypes.map((ingredientType: IngredientType) => [
      ingredientType.id,
      ingredientType.emoji.length > 0
        ? `${ingredientType.emoji} ${ingredientType.name}`
        : ingredientType.name,
    ]),
  );
  const aisleShares: ShareOfTotal[] = shareOfTotal(
    shoppedIngredients.flatMap(
      (ingredient: Ingredient) => typeNamesById.get(ingredient.typeId) ?? [],
    ),
    shoppedIngredients.length,
  );

  return {
    isBasedOnCookings,
    dishTypes: dishTypes.slice(0, 3),
    cravings: cravings.slice(0, 3),
    starIngredient:
      ingredientShares.length > 0
        ? { name: ingredientShares[0].label, recipeCount: ingredientShares[0].count }
        : null,
    topAisle: aisleShares[0] ?? null,
    profileSentence: describeTasteProfile(cravings[0] ?? null, seasons[0] ?? null),
  };
}

function shareTagsOfCategory(recipes: DashboardRecipe[], category: TagCategory): ShareOfTotal[] {
  return shareOfTotal(
    recipes.flatMap((recipe: DashboardRecipe) =>
      recipe.tags
        .filter((tag: RecipeTag) => tag.category === category)
        .map((tag: RecipeTag) => tag.name),
    ),
    recipes.length,
  );
}

/** Compte chaque libellé ; la part est calculée sur `total` (arrondie au pour cent). */
export function shareOfTotal(labels: string[], total: number): ShareOfTotal[] {
  const countsByLabel: Map<string, number> = new Map();
  for (const label of labels) {
    countsByLabel.set(label, (countsByLabel.get(label) ?? 0) + 1);
  }
  return [...countsByLabel.entries()]
    .map(([label, count]: [string, number]) => ({
      label,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort(
      (first: ShareOfTotal, second: ShareOfTotal) =>
        second.count - first.count || first.label.localeCompare(second.label, 'fr'),
    );
}

/** « Votre envie n° 1 : réconfortant, plutôt en hiver. » */
export function describeTasteProfile(
  topCraving: ShareOfTotal | null,
  topSeason: ShareOfTotal | null,
): string | null {
  if (topCraving === null) {
    return null;
  }
  const seasonPart: string =
    topSeason === null ? '' : `, plutôt en ${topSeason.label.toLocaleLowerCase('fr')}`;
  return `Votre envie n° 1 : ${topCraving.label.toLocaleLowerCase('fr')}${seasonPart}.`;
}

/** Le carnet : ajouts des 6 derniers mois, sources préférées, ce qui reste à compléter. */
export function buildNotebook(
  recipes: DashboardRecipe[],
  periodStart: Date | null,
  today: Date,
): DashboardNotebook {
  const photoCount: number = recipes.filter(
    (recipe: DashboardRecipe) => recipe.photoUrl !== null,
  ).length;
  return {
    additionBars: countByMonth(
      recipes.map((recipe: DashboardRecipe) => new Date(recipe.createdAt)),
      new Date(today.getFullYear(), today.getMonth() - 5, 1),
      6,
      today,
    ),
    addedInPeriodCount: recipes.filter((recipe: DashboardRecipe) =>
      isInPeriod(recipe.createdAt, periodStart),
    ).length,
    sources: rankRecipeSources(recipes).slice(0, 3),
    photoCount,
    withoutPhotoCount: recipes.length - photoCount,
    withoutDurationCount: recipes.filter(
      (recipe: DashboardRecipe) =>
        totalRecipeMinutes(recipe.preparationMinutes, recipe.cookingMinutes) === null,
    ).length,
  };
}

/**
 * La source d'une recette, sans la page ni le support : « Livre Daily-cieux p. 70 » →
 * « Daily-cieux », un lien → le site (« instagram.com »). `null` si l'origine est vide.
 */
export function toRecipeSourceLabel(origin: string): string | null {
  const recipeOrigin: RecipeOrigin | null = parseRecipeOrigin(origin);
  if (recipeOrigin === null) {
    return null;
  }
  if (recipeOrigin.kind === 'link') {
    return recipeOrigin.label;
  }
  const sourceLabel: string = recipeOrigin.text
    .replace(/^(livre|magazine|revue|site)\s+/i, '')
    .replace(/[\s,]+p(age|\.)?\s*\d+.*$/i, '')
    .trim();
  return sourceLabel.length > 0 ? sourceLabel : recipeOrigin.text;
}

/** Sources classées par nombre de recettes ; « Daily-cieux » et « Daily-Cieux » vont ensemble. */
export function rankRecipeSources(recipes: DashboardRecipe[]): RecipeSource[] {
  const spellingsBySourceKey: Map<string, Map<string, number>> = new Map();
  for (const recipe of recipes) {
    const sourceLabel: string | null = toRecipeSourceLabel(recipe.origin);
    if (sourceLabel === null) {
      continue;
    }
    const sourceKey: string = sourceLabel.toLocaleLowerCase('fr');
    const spellings: Map<string, number> = spellingsBySourceKey.get(sourceKey) ?? new Map();
    spellings.set(sourceLabel, (spellings.get(sourceLabel) ?? 0) + 1);
    spellingsBySourceKey.set(sourceKey, spellings);
  }
  return [...spellingsBySourceKey.values()]
    .map((spellings: Map<string, number>): RecipeSource => {
      const sortedSpellings: [string, number][] = [...spellings.entries()].sort(
        (first: [string, number], second: [string, number]) => second[1] - first[1],
      );
      return {
        label: sortedSpellings[0][0],
        recipeCount: sortedSpellings.reduce(
          (recipeTotal: number, [, count]: [string, number]) => recipeTotal + count,
          0,
        ),
      };
    })
    .sort(
      (first: RecipeSource, second: RecipeSource) =>
        second.recipeCount - first.recipeCount || first.label.localeCompare(second.label, 'fr'),
    );
}

/**
 * Les oubliées, sur tout l'historique : jamais cuisinées (par titre), et pas cuisinées depuis
 * `FORGOTTEN_AFTER_DAYS` jours (la plus ancienne d'abord).
 */
export function findForgottenRecipes(
  recipes: DashboardRecipe[],
  cookings: DashboardCooking[],
  today: Date,
): DashboardForgotten {
  const lastCookedAtByRecipeId: Map<string, string> = new Map();
  for (const cooking of cookings) {
    const lastCookedAt: string | undefined = lastCookedAtByRecipeId.get(cooking.recipeId);
    if (
      lastCookedAt === undefined ||
      new Date(cooking.cookedAt).getTime() > new Date(lastCookedAt).getTime()
    ) {
      lastCookedAtByRecipeId.set(cooking.recipeId, cooking.cookedAt);
    }
  }
  const byTitle = (first: DashboardRecipe, second: DashboardRecipe): number =>
    first.title.localeCompare(second.title, 'fr');
  return {
    neverCookedRecipes: recipes
      .filter((recipe: DashboardRecipe) => !lastCookedAtByRecipeId.has(recipe.id))
      .sort(byTitle),
    longAgoRecipes: recipes
      .flatMap((recipe: DashboardRecipe): ForgottenRecipe[] => {
        const lastCookedAt: string | undefined = lastCookedAtByRecipeId.get(recipe.id);
        if (lastCookedAt === undefined) {
          return [];
        }
        const daysSinceLastCooking: number =
          toDayNumber(today) - toDayNumber(new Date(lastCookedAt));
        return daysSinceLastCooking >= FORGOTTEN_AFTER_DAYS
          ? [{ recipe, lastCookedAt, daysSinceLastCooking }]
          : [];
      })
      .sort(
        (first: ForgottenRecipe, second: ForgottenRecipe) =>
          second.daysSinceLastCooking - first.daysSinceLastCooking ||
          byTitle(first.recipe, second.recipe),
      ),
  };
}

/** « il y a 3 mois », « il y a 75 jours ». */
export function describeDaysAgo(dayCount: number): string {
  if (dayCount >= 365) {
    const yearCount: number = Math.floor(dayCount / 365);
    return `il y a ${yearCount} ${yearCount === 1 ? 'an' : 'ans'}`;
  }
  if (dayCount >= 60) {
    return `il y a ${Math.floor(dayCount / 30)} mois`;
  }
  return `il y a ${dayCount} ${dayCount === 1 ? 'jour' : 'jours'}`;
}

/** Les courses de la période : sorties, recettes au menu, articles hors recettes les plus achetés. */
export function buildShoppingStats(
  periodShoppingTrips: DashboardShoppingTrip[],
  allCookings: DashboardCooking[],
  recipesById: Map<string, DashboardRecipe>,
): DashboardShopping {
  const menuEvents: RecipeEvent[] = periodShoppingTrips.flatMap(
    (shoppingTrip: DashboardShoppingTrip) =>
      shoppingTrip.recipeIds.map((recipeId: string) => ({
        recipeId,
        at: shoppingTrip.finishedAt,
      })),
  );
  const cookedAfterMenuCount: number = menuEvents.filter((menuEvent: RecipeEvent) =>
    allCookings.some(
      (cooking: DashboardCooking) =>
        cooking.recipeId === menuEvent.recipeId &&
        new Date(cooking.cookedAt).getTime() >= new Date(menuEvent.at).getTime(),
    ),
  ).length;
  const extraItemNames: string[] = periodShoppingTrips.flatMap(
    (shoppingTrip: DashboardShoppingTrip) => shoppingTrip.extraItemNames,
  );
  const spellingByKey: Map<string, string> = new Map();
  for (const extraItemName of extraItemNames) {
    const extraItemKey: string = extraItemName.trim().toLocaleLowerCase('fr');
    if (!spellingByKey.has(extraItemKey)) {
      spellingByKey.set(extraItemKey, extraItemName.trim());
    }
  }
  return {
    tripCount: periodShoppingTrips.length,
    menuRecipeCount: menuEvents.length,
    topMenuRecipes: rankRecipes(menuEvents, recipesById).slice(0, 3),
    cookedAfterMenuPercent:
      menuEvents.length > 0 ? Math.round((cookedAfterMenuCount / menuEvents.length) * 100) : null,
    topExtraItems: shareOfTotal(
      extraItemNames.map(
        (extraItemName: string) =>
          spellingByKey.get(extraItemName.trim().toLocaleLowerCase('fr')) ?? extraItemName,
      ),
      extraItemNames.length,
    )
      .slice(0, 5)
      .map((extraItemShare: ShareOfTotal) => ({
        name: extraItemShare.label,
        count: extraItemShare.count,
      })),
  };
}

/**
 * Quelques recettes à essayer, qui changent chaque jour (et restent les mêmes dans la journée) :
 * on part d'une recette différente chaque jour, puis on avance d'un pas régulier dans la liste
 * pour ne pas proposer que des recettes qui se suivent (toutes en « C »).
 */
export function pickDailyRecipes(
  recipes: DashboardRecipe[],
  recipeCount: number,
  today: Date,
): DashboardRecipe[] {
  if (recipes.length <= recipeCount) {
    return recipes;
  }
  const firstIndex: number = toDayNumber(today) % recipes.length;
  const step: number = Math.floor(recipes.length / recipeCount);
  return Array.from(
    { length: recipeCount },
    (_: unknown, offset: number) => recipes[(firstIndex + offset * step) % recipes.length],
  );
}
