import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  ResourceRef,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardApi } from '../../../core/dashboard/dashboard-api';
import {
  buildDashboardStats,
  describeDaysAgo,
  describePeriod,
  pickDailyRecipes,
} from '../../../core/dashboard/dashboard-stats';
import {
  DASHBOARD_PERIOD_OPTIONS,
  DashboardData,
  DashboardForgotten,
  DashboardPeriod,
  DashboardPeriodOption,
  DashboardRecipe,
  DashboardStats,
  ForgottenRecipe,
  RecipeRanking,
  RhythmBar,
} from '../../../core/dashboard/dashboard.model';
import { MenuEntry } from '../../../core/shopping-list/shopping-list.model';
import { ShoppingListApi } from '../../../core/shopping-list/shopping-list-api';
import { RecipePhoto } from '../../recipes/recipe-photo/recipe-photo';

/** Une recette oubliée et ce qu'on en dit (« il y a 3 mois »). */
type ForgottenRow = {
  recipe: DashboardRecipe;
  detail: string | null;
};

/** Un groupe d'oubliées : pas cuisinées depuis longtemps, ou jamais cuisinées. */
type ForgottenGroup = {
  hint: string;
  rows: ForgottenRow[];
};

/** Une marche du podium : la recette, sa place et la hauteur de la marche. */
type PodiumStep = {
  ranking: RecipeRanking;
  place: number;
};

const MONTH_NAMES: readonly string[] = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** Nombre de recettes jamais cuisinées proposées chaque jour dans « Les oubliées ». */
const DAILY_SUGGESTION_COUNT: number = 4;

/**
 * Tableau de bord : les chiffres du carnet façon magazine (podium, records, rythme, goûts,
 * carnet, courses, recettes oubliées), pour le mois, l'année ou depuis toujours.
 * Tous les calculs sont dans `core/dashboard/dashboard-stats.ts`.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, RecipePhoto],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly dashboardApi: DashboardApi = inject(DashboardApi);
  private readonly shoppingListApi: ShoppingListApi = inject(ShoppingListApi);

  /** La date du jour, figée à l'ouverture de la page. */
  private readonly today: Date = new Date();

  protected readonly periodOptions: readonly DashboardPeriodOption[] = DASHBOARD_PERIOD_OPTIONS;
  protected readonly skeletonCards: readonly number[] = [1, 2, 3, 4];

  private readonly selectedPeriodState: WritableSignal<DashboardPeriod> = signal('annee');
  protected readonly selectedPeriod: Signal<DashboardPeriod> =
    this.selectedPeriodState.asReadonly();

  protected readonly dashboardDataResource: ResourceRef<DashboardData | undefined> = resource({
    loader: (): Promise<DashboardData> => this.dashboardApi.fetchDashboardData(),
  });

  /** Recettes déjà au menu, pour le bouton panier des oubliées. */
  private readonly menuEntriesResource: ResourceRef<MenuEntry[] | undefined> = resource({
    loader: (): Promise<MenuEntry[]> => this.shoppingListApi.fetchMenuEntries(),
  });

  private readonly addedToMenuRecipeIdsState: WritableSignal<ReadonlySet<string>> = signal(
    new Set<string>(),
  );
  private readonly busyRecipeIdsState: WritableSignal<ReadonlySet<string>> = signal(
    new Set<string>(),
  );
  protected readonly busyRecipeIds: Signal<ReadonlySet<string>> =
    this.busyRecipeIdsState.asReadonly();

  private readonly menuErrorMessageState: WritableSignal<string | null> = signal(null);
  protected readonly menuErrorMessage: Signal<string | null> =
    this.menuErrorMessageState.asReadonly();

  protected readonly stats: Signal<DashboardStats | null> = computed(() =>
    this.dashboardDataResource.hasValue()
      ? buildDashboardStats(this.dashboardDataResource.value(), this.selectedPeriod(), this.today)
      : null,
  );

  /** « Votre année 2026 en cuisine », selon la période. */
  protected readonly periodHeadline: Signal<string> = computed(() => {
    switch (this.selectedPeriod()) {
      case 'mois':
        return `Votre mois de ${MONTH_NAMES[this.today.getMonth()]} en cuisine`;
      case 'annee':
        return `Votre année ${this.today.getFullYear()} en cuisine`;
      case 'toujours':
        return 'Tout votre parcours en cuisine';
    }
  });

  protected readonly periodDescription: Signal<string> = computed(() =>
    describePeriod(this.selectedPeriod()),
  );

  /** Le podium dans l'ordre d'affichage : 2e, 1er, 3e. */
  protected readonly podiumSteps: Signal<PodiumStep[]> = computed(() => {
    const podium: RecipeRanking[] = this.stats()?.podium ?? [];
    const podiumSteps: PodiumStep[] = podium
      .slice(0, 3)
      .map((ranking: RecipeRanking, index: number) => ({ ranking, place: index + 1 }));
    return [podiumSteps[1], podiumSteps[0], podiumSteps[2]].filter(
      (podiumStep: PodiumStep | undefined): podiumStep is PodiumStep => podiumStep !== undefined,
    );
  });

  /** Les oubliées : les plus anciennes, puis quelques jamais cuisinées qui changent chaque jour. */
  protected readonly forgottenGroups: Signal<ForgottenGroup[]> = computed(() => {
    const forgotten: DashboardForgotten | undefined = this.stats()?.forgotten;
    if (forgotten === undefined) {
      return [];
    }
    const forgottenGroups: ForgottenGroup[] = [];
    if (forgotten.longAgoRecipes.length > 0) {
      forgottenGroups.push({
        hint: 'Pas cuisinées depuis longtemps',
        rows: forgotten.longAgoRecipes
          .slice(0, DAILY_SUGGESTION_COUNT)
          .map((forgottenRecipe: ForgottenRecipe) => ({
            recipe: forgottenRecipe.recipe,
            detail: describeDaysAgo(forgottenRecipe.daysSinceLastCooking),
          })),
      });
    }
    const neverCookedCount: number = forgotten.neverCookedRecipes.length;
    if (neverCookedCount > 0) {
      forgottenGroups.push({
        hint: `${neverCookedCount} ${neverCookedCount === 1 ? 'recette jamais cuisinée' : 'recettes jamais cuisinées'} · et si vous essayiez aujourd'hui…`,
        rows: pickDailyRecipes(
          forgotten.neverCookedRecipes,
          DAILY_SUGGESTION_COUNT,
          this.today,
        ).map((recipe: DashboardRecipe) => ({ recipe, detail: null })),
      });
    }
    return forgottenGroups;
  });

  protected readonly menuRecipeIds: Signal<ReadonlySet<string>> = computed(() => {
    const menuRecipeIds: Set<string> = new Set(this.addedToMenuRecipeIdsState());
    if (this.menuEntriesResource.hasValue()) {
      for (const menuEntry of this.menuEntriesResource.value()) {
        menuRecipeIds.add(menuEntry.recipeId);
      }
    }
    return menuRecipeIds;
  });

  protected selectPeriod(period: DashboardPeriod): void {
    this.selectedPeriodState.set(period);
  }

  /** Hauteur d'une barre en % de la plus haute (une barre vide garde un filet visible). */
  protected barHeightPercent(rhythmBar: RhythmBar, rhythmBars: RhythmBar[]): number {
    const highestCount: number = Math.max(
      ...rhythmBars.map((otherBar: RhythmBar) => otherBar.count),
    );
    return highestCount === 0 ? 0 : Math.round((rhythmBar.count / highestCount) * 100);
  }

  protected countLabel(count: number, singular: string, plural: string): string {
    return count === 1 ? singular : plural;
  }

  /** Met une recette oubliée au menu, pour son nombre de parts de base. */
  protected async addForgottenRecipeToMenu(recipe: DashboardRecipe): Promise<void> {
    this.menuErrorMessageState.set(null);
    this.busyRecipeIdsState.update((busyRecipeIds: ReadonlySet<string>) =>
      new Set(busyRecipeIds).add(recipe.id),
    );
    try {
      await this.shoppingListApi.addRecipeToShoppingList(recipe.id, recipe.baseServings);
      this.addedToMenuRecipeIdsState.update((recipeIds: ReadonlySet<string>) =>
        new Set(recipeIds).add(recipe.id),
      );
    } catch {
      this.menuErrorMessageState.set("La recette n'a pas pu être mise au menu. Réessayez.");
    } finally {
      this.busyRecipeIdsState.update((busyRecipeIds: ReadonlySet<string>) => {
        const nextBusyRecipeIds: Set<string> = new Set(busyRecipeIds);
        nextBusyRecipeIds.delete(recipe.id);
        return nextBusyRecipeIds;
      });
    }
  }
}
