---
name: ajouter-recettes
description: Ajoute des recettes dans Tastimii à partir de photos (livre, magazine, fiches Hello Fresh recto/verso) ou d'un texte. À utiliser dès que Corentin ou Marine envoient des photos de recettes, disent « ajoute cette recette », « crée ces recettes », ou demandent de corriger une recette déjà saisie (durées, étapes).
---

# Ajouter des recettes depuis des photos

Toujours parler en français. Les recettes vont directement dans la base Supabase partagée (vraies
données) : pas de code à modifier, pas de commit, pas de déploiement.

## Déroulé

1. **Synchroniser** (skill `synchro-pc`, au moins `git pull`) : le guide ou le script ont pu
   changer sur l'autre PC.
2. **Lire `docs/saisie-recettes.md`** : c'est la référence de style (étapes en puces à
   l'infinitif, sans point final ni parenthèses, quatre étapes proposées, unités g/mL, origine,
   astuces reformulées, règles Hello Fresh). Le suivre à la lettre.
3. **Lire le catalogue** pour réutiliser ingrédients et tags existants :
   `node .claude/skills/ajouter-recettes/creer-recettes.mjs --catalogue`
4. **Lire chaque photo** et compter les recettes (une fiche Hello Fresh = recto + verso = une
   seule recette). Repérer les quantités notées à la main : elles remplacent celles imprimées.
5. **Écrire un fichier JSON dans le scratchpad** (format décrit en tête du script) :
   - `lines` dans l'ordre de la recette ; noms d'ingrédients existants à l'identique, au singulier ;
   - sel, poivre, huile « pour la cuisson » : `[nom, null, ""]` (« au goût ») ;
   - nouveaux ingrédients décrits dans `newIngredients` avec leur type exact (`Légumes`, `Fruits`,
     `Herbes fraîches`, `Épices, aromates et condiments`, `Épicerie salée`, `Épicerie sucrée`,
     `Œufs et produits laitiers`, `Viandes`, `Poissons et fruits de mer`, `Boulangerie`,
     `Surgelés`) ; `home: true` pour le placard (épices, vinaigres, moutarde, bouillons, farine,
     sucre, lait, huile) ;
   - `tags` parmi les existants : types de plat (plusieurs), au plus une saison, envies. Si un tag
     manque, le proposer à Corentin ou Marine au lieu de l'inventer ;
   - durées absentes : `null` (ne pas inventer ; une estimation doit être signalée).
6. **Lancer** : `node .claude/skills/ajouter-recettes/creer-recettes.mjs <fichier.json>`.
   Node est dans `C:\Program Files\nodejs` sur ce PC : dans Git Bash, préfixer
   `export PATH="/c/Program Files/nodejs:$PATH"`. Relancer après une correction ne crée pas de
   doublon (les titres existants sont sautés).
   Depuis le script 014, la base demande d'être connecté : le script lit le compte dans les
   variables `TASTIMII_EMAIL` et `TASTIMII_PASSWORD`. Ne jamais les taper ni demander le mot de
   passe dans le chat : Corentin ou Marine les renseignent eux-mêmes (variables d'environnement
   Windows, ou `$env:TASTIMII_EMAIL = '…'` dans leur terminal). Sans elles : erreur 401/403.
7. **Vérifier en ligne** une ou deux recettes : `https://cvillemus.github.io/tastimii/recettes/<id>`
   (le statut HTTP 404 est normal sur GitHub Pages ; lire la page avec `get_page_text` après ~4 s).
8. **Rendre compte** : un tableau (titre, parts, durées, tags), les ingrédients créés, et tout ce
   qui est à vérifier ou à compléter (durées vides, titres déduits, étape coupée sur la photo,
   quantité illisible).

## Corriger une recette existante

Lire la recette (`recipe?id=eq.<id>&select=*`), puis `PATCH` uniquement les colonnes concernées
avec le jeton du compte connecté (même connexion et mêmes en-têtes que le script). Ne jamais supprimer une recette, un ingrédient
ou un tag réels : c'est à Corentin ou Marine de le faire dans l'app.

## Quand Corentin ou Marine corrigent une recette dans l'app

Relire leur version et reporter la nouvelle règle dans `docs/saisie-recettes.md` (puis commit
`docs: …` et push) : le guide doit apprendre de chaque correction.
