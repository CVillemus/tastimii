import { describe, expect, it } from 'vitest';
import { Ingredient, IngredientType } from '../ingredients/ingredient.model';
import {
  buildDashboardStats,
  buildRhythmBars,
  countLongestWeekStreak,
  describeDaysAgo,
  describeSignatureRecipe,
  findFavoriteWeekday,
  findForgottenRecipes,
  findRecipeRecords,
  pickDailyRecipes,
  rankRecipeSources,
  toRecipeSourceLabel,
} from './dashboard-stats';
import {
  DashboardCooking,
  DashboardData,
  DashboardRecipe,
  DashboardStats,
  RecipeRanking,
} from './dashboard.model';

function makeRecipe(recipeChanges: Partial<DashboardRecipe> & { id: string }): DashboardRecipe {
  return {
    title: recipeChanges.id,
    baseServings: 4,
    preparationMinutes: null,
    cookingMinutes: null,
    photoUrl: null,
    origin: '',
    createdAt: '2026-11-12T10:00:00',
    tags: [],
    ingredientIds: [],
    ...recipeChanges,
  };
}

const butterChicken: DashboardRecipe = makeRecipe({
  id: 'butter-chicken',
  title: 'Butter chicken',
  preparationMinutes: 20,
  cookingMinutes: 40,
  photoUrl: 'photo.jpg',
  origin: 'Livre Daily-cieux p. 70',
  tags: [
    { id: 'mijote', name: 'Mijoté', category: 'type_de_plat' },
    { id: 'reconfortant', name: 'Réconfortant', category: 'envie' },
    { id: 'hiver', name: 'Hiver', category: 'saison' },
  ],
  ingredientIds: ['poulet', 'oignon', 'sel'],
});
const lentils: DashboardRecipe = makeRecipe({
  id: 'lentilles',
  title: 'Lentilles saucisse',
  preparationMinutes: 10,
  baseServings: 6,
  origin: 'Livre Daily-Cieux',
  tags: [{ id: 'reconfortant', name: 'Réconfortant', category: 'envie' }],
  ingredientIds: ['lentilles', 'oignon', 'saucisse', 'sel'],
});
const salad: DashboardRecipe = makeRecipe({
  id: 'salade',
  title: 'Salade grecque',
  origin: 'https://www.instagram.com/reel/abc',
  createdAt: '2026-12-02T10:00:00',
  tags: [{ id: 'leger', name: 'Léger', category: 'envie' }],
  ingredientIds: ['feta'],
});

const vegetables: IngredientType = { id: 'legumes', name: 'Légumes', emoji: '🥕' };
const meat: IngredientType = { id: 'viande', name: 'Viande', emoji: '🥩' };
function makeIngredient(id: string, typeId: string, isUsuallyAtHome: boolean = false): Ingredient {
  return { id, name: id, typeId, defaultUnit: '', isUsuallyAtHome };
}
const ingredients: Ingredient[] = [
  makeIngredient('poulet', 'viande'),
  makeIngredient('saucisse', 'viande'),
  makeIngredient('oignon', 'legumes'),
  makeIngredient('lentilles', 'legumes'),
  makeIngredient('feta', 'legumes'),
  makeIngredient('sel', 'legumes', true),
];

function cooking(recipeId: string, cookedAt: string, servings: number = 4): DashboardCooking {
  return { recipeId, cookedAt, servings };
}

// Un samedi.
const today: Date = new Date(2026, 11, 5, 18, 0);

const dashboardData: DashboardData = {
  recipes: [butterChicken, lentils, salad],
  cookings: [
    cooking('butter-chicken', '2026-12-01T19:00:00', 2),
    cooking('butter-chicken', '2026-12-04T19:00:00', 4),
    cooking('lentilles', '2026-12-03T19:00:00', 6),
    cooking('lentilles', '2026-08-20T19:00:00', 6),
    cooking('recette-supprimee', '2026-12-02T19:00:00'),
  ],
  shoppingTrips: [
    {
      finishedAt: '2026-11-30T11:00:00',
      recipeIds: ['butter-chicken', 'salade'],
      extraItemNames: ['Café', 'café ', 'Liquide vaisselle'],
    },
    { finishedAt: '2026-12-03T11:00:00', recipeIds: ['butter-chicken'], extraItemNames: ['Café'] },
  ],
  ingredients,
  ingredientTypes: [vegetables, meat],
};

describe('tableau de bord', () => {
  it('compte les plats et les parts de la période choisie', () => {
    const monthStats: DashboardStats = buildDashboardStats(dashboardData, 'mois', today);
    expect(monthStats.headline).toEqual({
      recipeCount: 3,
      cookedDishCount: 4,
      servedServingCount: 16,
      ingredientCount: 6,
    });
    const allTimeStats: DashboardStats = buildDashboardStats(dashboardData, 'toujours', today);
    expect(allTimeStats.headline.cookedDishCount).toBe(5);
  });

  it('classe les recettes les plus cuisinées en ignorant les recettes supprimées', () => {
    const podium: RecipeRanking[] = buildDashboardStats(dashboardData, 'annee', today).podium;
    expect(podium.map((ranking: RecipeRanking) => [ranking.recipe.title, ranking.count])).toEqual([
      ['Butter chicken', 2],
      ['Lentilles saucisse', 2],
    ]);
    // À égalité, la plus récemment cuisinée passe devant.
    expect(podium[0].lastAt).toBe('2026-12-04T19:00:00');
  });

  it('trouve une petite phrase pour la recette en tête', () => {
    expect(describeSignatureRecipe([])).toBeNull();
    expect(
      describeSignatureRecipe([{ recipe: butterChicken, count: 9, lastAt: '2026-12-01' }]),
    ).toBe('Butter chicken, 9 fois : votre plat signature.');
    expect(
      describeSignatureRecipe([{ recipe: butterChicken, count: 1, lastAt: '2026-12-01' }]),
    ).toBe('Butter chicken ouvre le bal.');
    expect(
      describeSignatureRecipe([
        { recipe: butterChicken, count: 3, lastAt: '2026-12-01' },
        { recipe: lentils, count: 3, lastAt: '2026-12-01' },
      ]),
    ).toBe('Ex æquo en tête : Butter chicken et Lentilles saucisse, 3 fois chacune.');
  });

  it('trouve les records du carnet', () => {
    expect(
      findRecipeRecords([butterChicken, lentils, salad]).map((recipeRecord) => [
        recipeRecord.label,
        recipeRecord.recipe.title,
        recipeRecord.valueLabel,
      ]),
    ).toEqual([
      ['La plus rapide', 'Lentilles saucisse', '10 min'],
      ['La plus patiente', 'Butter chicken', '1 h'],
      ['La plus fournie', 'Lentilles saucisse', '4 ingrédients'],
      ['La plus généreuse', 'Lentilles saucisse', '6 parts'],
    ]);
    expect(findRecipeRecords([])).toEqual([]);
  });

  it('trouve le jour préféré seulement s’il se détache', () => {
    const saturday: Date = new Date(2026, 11, 5);
    const sunday: Date = new Date(2026, 11, 6);
    expect(findFavoriteWeekday([saturday])).toBeNull();
    expect(findFavoriteWeekday([saturday, saturday, sunday])).toBe('samedi');
    expect(findFavoriteWeekday([saturday, saturday, sunday, sunday])).toBeNull();
  });

  it('compte la plus longue série de semaines avec un plat cuisiné', () => {
    expect(countLongestWeekStreak([])).toBe(0);
    expect(
      countLongestWeekStreak([
        new Date(2026, 9, 25), // dimanche : semaine du 19/10
        new Date(2026, 9, 26), // lundi : semaine du 26/10
        new Date(2026, 9, 28),
        new Date(2026, 10, 3), // semaine du 02/11
        new Date(2026, 10, 20), // semaine du 16/11 : la série est coupée
      ]),
    ).toBe(3);
  });

  it('découpe le mois en semaines et l’année en mois', () => {
    const monthBars = buildRhythmBars(
      [new Date(2026, 11, 1), new Date(2026, 11, 4)],
      'mois',
      today,
    );
    expect(monthBars.map((rhythmBar) => [rhythmBar.label, rhythmBar.count])).toEqual([
      ['1–7', 2],
      ['8–14', 0],
      ['15–21', 0],
      ['22–28', 0],
      ['29–31', 0],
    ]);
    expect(monthBars[0].isCurrent).toBe(true);
    const yearBars = buildRhythmBars([new Date(2026, 7, 20)], 'annee', today);
    expect(yearBars).toHaveLength(12);
    expect(yearBars[7]).toEqual({ label: 'A', count: 1, isCurrent: false });
    expect(yearBars[11].isCurrent).toBe(true);
    const allTimeBars = buildRhythmBars([], 'toujours', today);
    expect(allTimeBars[0].label).toBe('J');
    expect(allTimeBars[11].label).toBe('D');
  });

  it('décrit vos goûts à partir des plats cuisinés, sans les ingrédients souvent à la maison', () => {
    const tastes = buildDashboardStats(dashboardData, 'mois', today).tastes;
    expect(tastes.isBasedOnCookings).toBe(true);
    // 3 plats cuisinés ce mois-ci (la recette supprimée ne compte pas) : 2 butter chickens.
    expect(tastes.dishTypes).toEqual([{ label: 'Mijoté', count: 2, percent: 67 }]);
    expect(tastes.cravings[0]).toEqual({ label: 'Réconfortant', count: 3, percent: 100 });
    expect(tastes.starIngredient).toEqual({ name: 'oignon', recipeCount: 2 });
    expect(tastes.topAisle).toEqual({ label: '🥕 Légumes', count: 4, percent: 67 });
    expect(tastes.profileSentence).toBe('Votre envie n° 1 : réconfortant, plutôt en hiver.');
  });

  it('se rabat sur le carnet quand rien n’est encore cuisiné', () => {
    const tastes = buildDashboardStats({ ...dashboardData, cookings: [] }, 'mois', today).tastes;
    expect(tastes.isBasedOnCookings).toBe(false);
    expect(tastes.cravings.map((share) => share.label)).toEqual(['Réconfortant', 'Léger']);
  });

  it('retrouve la source d’une recette', () => {
    expect(toRecipeSourceLabel('Livre Daily-cieux p. 70')).toBe('Daily-cieux');
    expect(toRecipeSourceLabel('Magazine Marmiton p. 73')).toBe('Marmiton');
    expect(toRecipeSourceLabel('Hello Fresh')).toBe('Hello Fresh');
    expect(toRecipeSourceLabel('https://www.instagram.com/reel/abc')).toBe('instagram.com');
    expect(toRecipeSourceLabel('  ')).toBeNull();
    expect(rankRecipeSources([butterChicken, lentils, salad])).toEqual([
      { label: 'Daily-cieux', recipeCount: 2 },
      { label: 'instagram.com', recipeCount: 1 },
    ]);
  });

  it('suit le carnet : ajouts récents et ce qui reste à compléter', () => {
    const notebook = buildDashboardStats(dashboardData, 'mois', today).notebook;
    expect(notebook.addedInPeriodCount).toBe(1);
    expect(notebook.additionBars.map((rhythmBar) => rhythmBar.count)).toEqual([0, 0, 0, 0, 2, 1]);
    expect(notebook.photoCount).toBe(1);
    expect(notebook.withoutPhotoCount).toBe(2);
    expect(notebook.withoutDurationCount).toBe(1);
  });

  it('retrouve les recettes oubliées sur tout l’historique', () => {
    const forgotten = findForgottenRecipes(
      [butterChicken, lentils, salad],
      [
        cooking('lentilles', '2026-08-20T19:00:00'),
        cooking('butter-chicken', '2026-11-20T19:00:00'),
      ],
      today,
    );
    expect(forgotten.neverCookedRecipes.map((recipe) => recipe.title)).toEqual(['Salade grecque']);
    expect(forgotten.longAgoRecipes).toEqual([
      { recipe: lentils, lastCookedAt: '2026-08-20T19:00:00', daysSinceLastCooking: 107 },
    ]);
    expect(describeDaysAgo(107)).toBe('il y a 3 mois');
    expect(describeDaysAgo(1)).toBe('il y a 1 jour');
    expect(describeDaysAgo(400)).toBe('il y a 1 an');
  });

  it('propose chaque jour d’autres recettes à essayer', () => {
    const recipes: DashboardRecipe[] = [butterChicken, lentils, salad];
    expect(pickDailyRecipes(recipes, 4, today)).toEqual(recipes);
    const todayPick: DashboardRecipe[] = pickDailyRecipes(recipes, 2, today);
    expect(todayPick).toHaveLength(2);
    expect(pickDailyRecipes(recipes, 2, new Date(2026, 11, 5, 8, 0))).toEqual(todayPick);
    expect(pickDailyRecipes(recipes, 2, new Date(2026, 11, 6))).not.toEqual(todayPick);
    const manyRecipes: DashboardRecipe[] = Array.from({ length: 12 }, (_: unknown, index: number) =>
      makeRecipe({ id: `recette-${index}` }),
    );
    const spreadPick: DashboardRecipe[] = pickDailyRecipes(manyRecipes, 4, today);
    expect(new Set(spreadPick).size).toBe(4);
    const pickedIndexes: number[] = spreadPick.map((recipe: DashboardRecipe) =>
      manyRecipes.indexOf(recipe),
    );
    expect((pickedIndexes[1] - pickedIndexes[0] + 12) % 12).toBe(3);
  });

  it('résume les courses de la période', () => {
    const shopping = buildDashboardStats(dashboardData, 'toujours', today).shopping;
    expect(shopping.tripCount).toBe(2);
    expect(shopping.menuRecipeCount).toBe(3);
    expect(shopping.topMenuRecipes.map((ranking) => [ranking.recipe.title, ranking.count])).toEqual(
      [
        ['Butter chicken', 2],
        ['Salade grecque', 1],
      ],
    );
    // Butter chicken cuisiné après les deux courses, la salade jamais : 2 sur 3.
    expect(shopping.cookedAfterMenuPercent).toBe(67);
    expect(shopping.topExtraItems).toEqual([
      { name: 'Café', count: 3 },
      { name: 'Liquide vaisselle', count: 1 },
    ]);
    const monthShopping = buildDashboardStats(dashboardData, 'mois', today).shopping;
    expect(monthShopping.tripCount).toBe(1);
    expect(
      buildDashboardStats({ ...dashboardData, shoppingTrips: [] }, 'mois', today).shopping,
    ).toEqual({
      tripCount: 0,
      menuRecipeCount: 0,
      topMenuRecipes: [],
      cookedAfterMenuPercent: null,
      topExtraItems: [],
    });
  });
});
