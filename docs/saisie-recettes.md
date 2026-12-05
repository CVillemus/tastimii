# Saisir une recette dans Tastimii

Règles de style tirées des recettes relues par Corentin et Marine (référence : « Coquillettes
jambon-fromage », relue le 15/11/2026). À suivre quand Claude crée ou complète une recette, par
exemple à partir d'une photo de livre.

## Étapes

- Partir des quatre étapes proposées, dans l'ordre : **Le calme avant la tempête** (préparer :
  laver, éplucher, couper, chauffer le bouillon…), **Le coup de feu** (cuisson active), **Lâcher
  prise** (le temps où la cuisson avance : mijoter, four, repos, frigo, mais aussi une cuisson qui
  dure et qu'on surveille de loin, comme un bouillon ajouté louche par louche pendant 8 à 10 min),
  **Le bouquet final** (assaisonner, dresser, servir). Ne retirer une étape que si la recette n'a
  vraiment rien à y mettre.
- Le texte d'une étape est une **liste à puces**, une action par puce.
- **Pas de point à la fin des phrases** dans les puces.
- Phrases courtes, à l'**infinitif** (« Émincer », « Faire revenir », « Ajouter »), y compris au
  milieu d'une phrase (« ajouter une louche à la fois », pas « ajoutée »).
- **Pas d'aparté entre parenthèses** : si une précision est utile, en faire une puce ou la mettre
  dans « Astuces et variantes ».
- Garder les durées et les repères de cuisson (« jusqu'à ce que les échalotes soient
  translucides », « environ 8 à 10 minutes, jusqu'à ce que les pâtes soient al dente »).
- Aller à l'essentiel : pas de geste évident en plus (« puis saler » quand le sel est déjà « au
  goût » dans les ingrédients).
- Reformuler avec ses propres mots plutôt que recopier le livre.

## Ingrédients

- Réutiliser les ingrédients existants avant d'en créer un nouveau (« Crème liquide » pour de la
  crème entière liquide, « Comté rapé », « Echalote »…). Les noms sont au **singulier**
  (« Coquillette », « Echalote »).
- Garder l'ordre de la liste du livre.
- Unités : poids en g, volumes en mL (1 L s'écrit 1000 mL, 15 cL s'écrit 150 mL), « nb » pour ce
  qu'on compte (2 échalotes), gousse, brin, cs, cc. Sel, poivre, huile « pour la cuisson » :
  « Aucune unité (au goût) ».
- Un nouvel ingrédient reçoit son type (rayon) et, s'il est souvent au placard (bouillon, épices,
  huile), la case « souvent à la maison ».

## Infos de la recette

- **Durées** (depuis le script 012) : deux champs séparés, **préparation** (`preparation_minutes`) et **cuisson** (`cooking_minutes`), comme dans les livres (« Préparation 10 min, cuisson 15 min »). Au moins une des deux est obligatoire ; sans cuisson (salade, tartinade…), laisser la cuisson vide (`null`), jamais 0.
- **Parts** : celles du livre.
- **Tags** : par catégorie, parmi les tags existants : un ou plusieurs types de plat (Pâtes,
  Gratin, Soupe…), au plus une saison (Été ou Hiver ; aucune = toute l'année), des envies
  (Réconfortant, Végétarien, Pour recevoir…). Les tags du livre se traduisent : « Familial » →
  Réconfortant, « Végétarien » → Végétarien. Ne pas créer de tag sans demander.
- **Origine** : `Livre <titre> p. <page>` (par exemple « Livre Daily-cieux p. 128 »), ou le lien
  web.
- **Astuces et variantes** : une ou deux phrases sur ce qui fait la recette (la technique, un
  ingrédient clé), écrites avec ses propres mots, pas l'introduction du livre.
- **Photo** : ajoutée par Corentin ou Marine depuis l'app.

## Fiches Hello Fresh

- Deux faces : le recto donne le titre, la photo et le temps (« En cuisine », « À table dans ») ;
  le verso donne les ingrédients pour 2 personnes et les 4 à 6 étapes. Quand seul le verso est
  fourni, déduire un titre court des ingrédients principaux (« Bœuf sauce Bercy, linguine et
  carottes »).
- **Parts** : 2. **Origine** : « Hello Fresh ».
- **Ingrédients** : la liste du haut plus « À ajouter vous-même ». Garder les quantités de la fiche
  quand elles n'ont pas d'équivalent en g ou mL (« 1 sachet », « 1 pot », « ½ cube », « 1 paquet ») ;
  une quantité notée à la main sur la fiche (« 395 g ») remplace celle imprimée.
- **Durées** : souvent absentes du verso ; les laisser vides plutôt que les inventer (Corentin et
  Marine les complètent). Avec le recto : cuisson = temps au four ou de mijotage indiqué dans les
  étapes, préparation = le reste du temps « À table dans ».
- **Étapes** : les quantités « par personne » de la fiche restent écrites par personne dans le
  texte (« 40 mL de bouillon par personne »). Les « CONSEIL » et « L'ASTUCE DU CHEF » vont dans
  « Astuces et variantes », reformulés.
