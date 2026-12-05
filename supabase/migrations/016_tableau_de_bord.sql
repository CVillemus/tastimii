-- Tastimii : tableau de bord.
--
-- 1. Remise à zéro du nombre de fois où chaque recette a été cuisinée.
-- 2. Historique des courses : chaque « Courses faites » est gardé (date, recettes du menu,
--    articles achetés), pour les stats du tableau de bord (recettes mises au menu, sorties
--    courses, articles les plus achetés). Rien n'est enregistré pour les courses déjà faites.
--
-- À coller dans Supabase → SQL Editor → Run. Relançable sans danger.
-- La version en ligne continue de marcher : « Courses faites » garde le même nom et le même
-- résultat, il enregistre seulement l'historique en plus.

-- 1. Remise à zéro.
--
-- Ce qui est effacé : les lignes de l'historique « Cuisinée » (table recipe_cooking) d'avant le
-- 01/12/2026. Ce sont les essais faits pendant les tests de la page Cuisine (au 05/12/2026 :
-- 3 lignes, Butter chicken et Soupe de lasagnes à la tomate le 13/11, Lentilles saucisse le 16/11).
-- Toutes les recettes repartent donc à « jamais cuisinée ». L'effacement est définitif.
--
-- Ce qui n'est PAS touché : les recettes, leurs ingrédients, tags et photos, la liste de courses,
-- la cuisine (kitchen_recipe), et tout ce qui sera marqué « Cuisinée » à partir du 01/12/2026
-- (la date limite est fixe : relancer le script ne trouve plus rien à effacer).

delete from public.recipe_cooking
where cooked_at < '2026-12-01T00:00:00+01:00';

-- 2. Historique des courses.

-- Une sortie courses = un « Courses faites ».
create table if not exists public.shopping_trip (
  id uuid primary key default gen_random_uuid(),
  finished_at timestamptz not null default now()
);

comment on table public.shopping_trip is
  'Historique : une ligne à chaque « Courses faites ».';

-- Les recettes qui étaient au menu (avec leur nombre de parts).
create table if not exists public.shopping_trip_recipe (
  id uuid primary key default gen_random_uuid(),
  shopping_trip_id uuid not null references public.shopping_trip (id) on delete cascade,
  recipe_id uuid not null references public.recipe (id) on delete cascade,
  servings integer not null check (servings > 0)
);

create index if not exists shopping_trip_recipe_recipe_id_index
  on public.shopping_trip_recipe (recipe_id);

comment on table public.shopping_trip_recipe is
  'Historique : les recettes au menu à chaque « Courses faites ».';

-- Les articles hors recettes achetés (cochés). Le nom est gardé, même si l'article est
-- supprimé ou renommé ensuite.
create table if not exists public.shopping_trip_extra_item (
  id uuid primary key default gen_random_uuid(),
  shopping_trip_id uuid not null references public.shopping_trip (id) on delete cascade,
  extra_item_id uuid references public.shopping_extra_item (id) on delete set null,
  name text not null
);

comment on table public.shopping_trip_extra_item is
  'Historique : les articles hors recettes cochés à chaque « Courses faites ».';

-- Seulement pour le compte connecté (comme les autres tables depuis le script 014).
do $$
declare
  history_table_name text;
begin
  foreach history_table_name in array array[
    'shopping_trip', 'shopping_trip_recipe', 'shopping_trip_extra_item'
  ]
  loop
    execute format('alter table public.%I enable row level security', history_table_name);
    execute format('revoke all on public.%I from anon', history_table_name);
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', history_table_name
    );
    execute format('drop policy if exists "connecté : tout faire" on public.%I', history_table_name);
    execute format(
      'create policy "connecté : tout faire" on public.%I for all to authenticated using (true) with check (true)',
      history_table_name
    );
  end loop;
end $$;

-- « Courses faites » : comme dans le script 015 (le menu passe en cuisine, les articles cochés
-- quittent la liste, toutes les cases sont décochées), et la sortie est gardée dans l'historique
-- s'il y avait au moins une recette au menu ou un article coché.
create or replace function public.finish_shopping()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  moved_recipe_count integer;
  new_shopping_trip_id uuid;
begin
  if exists (select 1 from shopping_list_recipe)
    or exists (
      select 1
      from shopping_extra_item
      where is_on_list
        and ('article|' || id::text) in (select line_key from shopping_list_checked_line)
    )
  then
    insert into shopping_trip default values returning id into new_shopping_trip_id;

    insert into shopping_trip_recipe (shopping_trip_id, recipe_id, servings)
    select new_shopping_trip_id, recipe_id, servings
    from shopping_list_recipe;

    insert into shopping_trip_extra_item (shopping_trip_id, extra_item_id, name)
    select new_shopping_trip_id, id, name
    from shopping_extra_item
    where is_on_list
      and ('article|' || id::text) in (select line_key from shopping_list_checked_line);
  end if;

  insert into kitchen_recipe (recipe_id, servings)
  select recipe_id, servings
  from shopping_list_recipe
  order by added_at;
  get diagnostics moved_recipe_count = row_count;

  update shopping_extra_item
  set is_on_list = false, quantity = ''
  where is_on_list
    and ('article|' || id::text) in (select line_key from shopping_list_checked_line);

  -- « where true » : Supabase refuse les suppressions sans condition.
  delete from shopping_list_recipe where true;
  delete from shopping_list_checked_line where true;

  return moved_recipe_count;
end;
$$;

revoke execute on function public.finish_shopping() from anon, public;
grant execute on function public.finish_shopping() to authenticated;
