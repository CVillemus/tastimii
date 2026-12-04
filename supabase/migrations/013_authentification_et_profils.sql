-- Tastimii : authentification (Supabase Auth), étape 1 sur 2.
-- Ajoute l'accès pour les utilisateurs connectés SANS retirer l'accès anonyme : la version en
-- ligne continue de marcher pendant le déploiement. L'accès anonyme est retiré par le script 014,
-- à lancer une fois la nouvelle version (avec page de connexion) en ligne.
-- À coller dans Supabase → SQL Editor → Run. Relançable sans erreur.
--
-- Pensé pour évoluer : un profil par compte (`profile`, avec un rôle), plusieurs comptes et le SSO
-- (Google, Microsoft…) se branchent ensuite sur Supabase Auth sans changer ces règles.

-- 1. Les tables de l'app : tout faire quand on est connecté.
do $$
declare
  table_name text;
begin
  for table_name in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists "connecté : tout faire" on public.%I', table_name);
    execute format(
      'create policy "connecté : tout faire" on public.%I for all to authenticated using (true) with check (true)',
      table_name
    );
  end loop;
end $$;

-- 2. Les fonctions de la page Cuisine.
grant execute on function public.finish_shopping() to authenticated;
grant execute on function public.mark_kitchen_recipe_cooked(uuid) to authenticated;

-- 3. Les photos (bucket recipe-photos) : ajouter, remplacer, supprimer quand on est connecté.
drop policy if exists "photos de recettes : lecture connecté" on storage.objects;
create policy "photos de recettes : lecture connecté"
  on storage.objects for select to authenticated using (bucket_id = 'recipe-photos');
drop policy if exists "photos de recettes : ajout connecté" on storage.objects;
create policy "photos de recettes : ajout connecté"
  on storage.objects for insert to authenticated with check (bucket_id = 'recipe-photos');
drop policy if exists "photos de recettes : modification connecté" on storage.objects;
create policy "photos de recettes : modification connecté"
  on storage.objects for update to authenticated using (bucket_id = 'recipe-photos');
drop policy if exists "photos de recettes : suppression connecté" on storage.objects;
create policy "photos de recettes : suppression connecté"
  on storage.objects for delete to authenticated using (bucket_id = 'recipe-photos');

-- 4. Un profil par compte : nom affiché et rôle (owner = propriétaire, member = membre).
--    Créé automatiquement à la création du compte. Base des futurs profils (coups de cœur,
--    notes par personne…).
create table if not exists public.profile (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now()
);

comment on table public.profile is
  'Un profil par compte Supabase Auth : nom affiché et rôle (owner, member).';

alter table public.profile enable row level security;
grant select, update on public.profile to authenticated;
drop policy if exists "profils : lecture connecté" on public.profile;
create policy "profils : lecture connecté"
  on public.profile for select to authenticated using (true);
drop policy if exists "profils : modifier le sien" on public.profile;
create policy "profils : modifier le sien"
  on public.profile for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Le tout premier compte est le propriétaire ; les suivants sont membres.
  insert into public.profile (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), ''),
    case when exists (select 1 from public.profile) then 'member' else 'owner' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_after_sign_up on auth.users;
create trigger create_profile_after_sign_up
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- Comptes déjà créés avant ce script : leur donner un profil.
insert into public.profile (id, display_name, role)
select
  users.id,
  split_part(users.email, '@', 1),
  case when row_number() over (order by users.created_at) = 1
    and not exists (select 1 from public.profile) then 'owner' else 'member' end
from auth.users as users
on conflict (id) do nothing;

-- 5. « Garder Supabase éveillé » (GitHub Actions) : une fonction minuscule, seule chose que
--    l'anonyme pourra encore appeler après le script 014.
create or replace function public.keep_awake()
returns integer
language sql
stable
as $$ select 1 $$;

grant execute on function public.keep_awake() to anon, authenticated;
