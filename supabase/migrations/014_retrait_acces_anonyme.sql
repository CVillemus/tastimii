-- Tastimii : authentification, étape 2 sur 2.
-- À lancer SEULEMENT quand la version avec page de connexion est en ligne ET que le compte existe
-- (Supabase → Authentication → Users). Après ce script, l'app n'est plus utilisable sans connexion.
-- À coller dans Supabase → SQL Editor → Run. Relançable sans erreur.

-- 1. Les tables : plus aucun droit pour l'anonyme (la clé publique seule ne suffit plus).
do $$
declare
  table_name text;
begin
  for table_name in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('drop policy if exists "tout le monde peut tout faire" on public.%I', table_name);
    execute format('revoke all on public.%I from anon', table_name);
  end loop;
end $$;

-- 2. Les fonctions de la page Cuisine.
revoke execute on function public.finish_shopping() from anon, public;
revoke execute on function public.mark_kitchen_recipe_cooked(uuid) from anon, public;

-- 3. Les photos : plus d'ajout, de modification ni de suppression anonymes. Le bucket reste
--    public en lecture : une photo s'affiche par son adresse, comme avant.
drop policy if exists "photos de recettes : lecture pour tous" on storage.objects;
drop policy if exists "photos de recettes : ajout pour tous" on storage.objects;
drop policy if exists "photos de recettes : modification pour tous" on storage.objects;
drop policy if exists "photos de recettes : suppression pour tous" on storage.objects;
