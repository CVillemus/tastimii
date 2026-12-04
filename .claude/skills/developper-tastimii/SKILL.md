---
name: developper-tastimii
description: Déroulé complet pour développer une fonctionnalité ou corriger l'app Tastimii (Angular + Supabase), de la synchronisation à la mise en ligne, avec les pièges déjà rencontrés sur ce projet. À utiliser dès qu'une demande touche au code, au design ou au schéma de la base.
---

# Développer sur Tastimii

Toujours parler en français. `CLAUDE.md` donne le projet, la stack et les conventions obligatoires :
ne pas les répéter ici, les appliquer.

## Façon de travailler avec Corentin et Marine

- **« Fais-le » ou « note-le » ?** Une remarque sans verbe d'action clair peut être une idée pour
  plus tard : demander. Une idée notée va dans `docs/idees.md` (« À faire »), puis commit + push.
- **Décisions de design ou de données** (catégories, noms, choix unique ou multiple…) : proposer 2
  ou 3 options avec une recommandation, puis attendre le choix avant de coder.
- **Ils taguent et rangent leurs recettes eux-mêmes** : ne pas classer leurs données à leur place
  sans le demander.
- **Commit et push seulement sur demande** (« committe et pousse »), sauf pour les documents
  (`docs/`, skills) qui servent à l'autre PC.

## Déroulé d'une fonctionnalité

1. `synchro-pc` (fetch/pull, `npm ci` si les dépendances ont changé, actions de l'autre PC).
2. Lire le code concerné (l'autre PC a pu beaucoup changer) et tenir la liste des étapes.
3. **Schéma de base modifié ?** Nouveau script `supabase/migrations/0NN_*.sql`, numéroté à la
   suite :
   - reprendre les données existantes, ajouter sans supprimer (la version en ligne continue de
     marcher) ;
   - le rendre relançable (`add column if not exists`, `on conflict do update`) : il est déjà
     arrivé qu'il soit lancé deux fois ;
   - c'est Corentin ou Marine qui le lancent (Supabase → SQL Editor → Run) ;
   - le code lit les nouvelles colonnes avec une valeur de repli (`row.colonne ?? ''`,
     `=== true`), pour ne pas casser avant la migration ;
   - après la migration, **vérifier** en lisant la base avant de pousser. Depuis le script 014,
     la clé publique seule ne lit plus rien : il faut le jeton du compte (connexion comme dans
     `creer-recettes.mjs`, avec `TASTIMII_EMAIL` / `TASTIMII_PASSWORD` renseignés par
     Corentin ou Marine), ou leur demander de vérifier dans Supabase ;
   - toute nouvelle table : RLS activée et politique pour `authenticated` (pas pour `anon`) ;
   - en local aussi l'app demande de se connecter : c'est Corentin ou Marine qui saisissent le
     mot de passe dans le navigateur (ne jamais le taper soi-même).
4. Coder en suivant `CLAUDE.md` ; la logique pure va dans des fonctions testées (`*.spec.ts`).
5. Vérifier :
   - `npx prettier --write "src/**/*.{ts,html,css}"`, `npm run test:ci`,
     `npm run build:github-pages` (doit passer sans erreur ni avertissement de budget) ;
   - dans le navigateur, serveur local `preview_start` avec le nom `tastimii` (`.claude/launch.json`),
     en desktop 1440×900 puis mobile 375 px : aucun débordement horizontal
     (`document.documentElement.scrollWidth === innerWidth`).
6. Mettre à jour :
   - `CHANGELOG.md`, section « À venir » (ce que Corentin et Marine voient, pas le code) ;
   - `docs/idees.md` (l'idée passe dans « Déjà fait » avec la date) ;
   - `CLAUDE.md` si le modèle de données ou une règle change ;
   - la skill `synchro-pc` (« Actions en attente ») s'il y a une migration ou une dépendance ;
   - `docs/saisie-recettes.md` si la saisie des recettes change.
7. Sur « committe et pousse » : `git fetch`/`pull`, transformer « À venir » du `CHANGELOG.md` en
   section datée (JJ/MM/AAAA) dans le même commit, commit en français (message < 72 caractères,
   sinon commitlint refuse), push, puis suivre le déploiement :
   `gh run list --workflow deploy-github-pages.yml --limit 1` / `gh run watch <id> --exit-status`.

## Environnement de ce PC (Windows)

- Git, GitHub CLI et Node ne sont pas toujours dans le PATH du shell : dans Git Bash,
  `export PATH="/c/Program Files/nodejs:/c/Program Files/Git/cmd:/c/Program Files/GitHub CLI:$PATH"`.
- Pas de Python : utiliser Node (`node -e …`) ou `sed` pour les petits scripts.
- PowerShell 5.1 abîme les accents en réécrivant un fichier (`Get-Content`/`Set-Content`) : ne pas
  l'utiliser pour modifier des fichiers ; préférer l'outil d'édition.
- Les messages de commit passent par un heredoc avec la ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Pièges déjà rencontrés

- **Signal Forms** : un `[formField]` lié à une valeur `undefined` casse le rendu (« this.field(...)
  is not a function ») ; l'attribut `maxlength` est interdit sur un `[formField]` (utiliser le
  validateur `maxLength`) ; une `<select>` dont les options arrivent après la valeur s'affiche
  vide : ajouter `[selected]` sur les options.
- **Navigateur** : changer de recette avec `history.pushState` ne recharge pas la page de détail ;
  utiliser `navigate`. Après un déploiement, recharger le site (l'ancien onglet garde l'ancienne
  version). Les captures d'écran échouent parfois (« page did not finish rendering ») : réessayer
  ou lire la page en texte.
- **Données réelles** : ne jamais supprimer de recette, d'ingrédient ou de tag réels pendant un
  test (l'outil le refuse de toute façon). Pour tester un ajout à la liste de courses, vérifier
  qu'elle est vide avant, et la remettre dans le même état après.
- **Sauvegardes** : les recettes ne vivent que dans Supabase (offre gratuite, sans sauvegarde
  téléchargeable) ; une sauvegarde automatique vers un dépôt GitHub **privé** est proposée mais
  pas encore faite (le dépôt `tastimii` est public).
