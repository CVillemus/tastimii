-- Tastimii : « Autre chose à acheter » (café, lait, liquide vaisselle…) dans la liste de courses.
--
-- 1. Table shopping_extra_item : les articles hors recettes, rangés dans un rayon (un type
--    d'ingrédient). Un article reste dans la table quand il quitte la liste (is_on_list = false) :
--    l'app le propose de nouveau, avec son rayon, la prochaine fois.
--    Une case cochée est enregistrée comme les autres lignes, dans shopping_list_checked_line,
--    avec la clé « article|<id> ».
-- 2. Trois rayons non alimentaires (ou presque) : Boissons, Entretien, Hygiène. Ils se renomment
--    ou se suppriment sur la page Ingrédients comme les autres.
-- 3. « Courses faites » : les articles cochés quittent la liste, ceux qui ne le sont pas restent.
--
-- À coller dans Supabase → SQL Editor → Run. Relançable sans erreur.
-- La version en ligne continue de marcher : elle ignore la nouvelle table.

-- 1. Les articles.
create table if not exists public.shopping_extra_item (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  -- Rayon de l'article ; null = « Autres » (rayon supprimé entre-temps).
  family_id uuid references public.ingredient_family (id) on delete set null,
  -- Quantité en texte libre (« 2 paquets », « 1 L ») ; vide = pas de quantité.
  quantity text not null default '',
  is_on_list boolean not null default false,
  added_at timestamptz not null default now()
);

comment on table public.shopping_extra_item is
  'Articles hors recettes (café, liquide vaisselle…). Gardés après les courses pour être reproposés.';

-- Un même nom (sans tenir compte des majuscules) ne fait qu'un article.
create unique index if not exists shopping_extra_item_name_unique
  on public.shopping_extra_item (lower(trim(name)));

-- Seulement pour le compte connecté (comme les autres tables depuis le script 014).
alter table public.shopping_extra_item enable row level security;
revoke all on public.shopping_extra_item from anon;
grant select, insert, update, delete on public.shopping_extra_item to authenticated;
drop policy if exists "connecté : tout faire" on public.shopping_extra_item;
create policy "connecté : tout faire" on public.shopping_extra_item
  for all to authenticated using (true) with check (true);

-- 2. Les nouveaux rayons (sans toucher à ceux qui existent déjà sous ce nom).
insert into public.ingredient_family (name, emoji) values
  ('Boissons', '☕'),
  ('Entretien', '🧽'),
  ('Hygiène', '🧴')
on conflict (name) do nothing;

-- 3. « Courses faites » : le menu passe en cuisine, les articles cochés quittent la liste,
--    puis toutes les cases sont décochées.
create or replace function public.finish_shopping()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  moved_recipe_count integer;
begin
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
