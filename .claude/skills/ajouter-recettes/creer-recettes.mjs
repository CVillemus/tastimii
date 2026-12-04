// Crée des recettes dans Tastimii comme le fait le formulaire de l'app (Supabase, clé publique).
// Usage (depuis la racine du projet) :
//   node .claude/skills/ajouter-recettes/creer-recettes.mjs <recettes.json>
//   node .claude/skills/ajouter-recettes/creer-recettes.mjs --catalogue   (liste types, ingrédients, tags)
//
// recettes.json :
// {
//   "newIngredients": { "<nom>": { "type": "<nom du type>", "unit": "g", "home": false } },
//   "recipes": [ {
//     "title": "…", "base_servings": 4, "preparation_minutes": 15, "cooking_minutes": 35,
//     "origin": "Livre Daily-cieux p. 128", "description": "<p>…</p>",
//     "preparation_steps": [ { "title": "Le calme avant la tempête", "content_html": "<ul><li><p>…</p></li></ul>" } ],
//     "lines": [ ["Coquillette", 320, "g"], ["Sel", null, ""] ],
//     "tags": ["Pâtes", "Réconfortant"]
//   } ]
// }
// Ingrédients et tags sont retrouvés par leur nom (sans tenir compte de la casse). Un ingrédient
// absent est créé d'après `newIngredients` (erreur s'il n'y est pas décrit). Un tag absent est une
// erreur : ne jamais créer de tag sans l'accord de Corentin ou Marine.
// Une recette dont le titre existe déjà est sautée : relancer le script ne crée pas de doublon.
import { readFileSync } from 'node:fs';

const environmentPath = new URL('../../../src/environments/environment.ts', import.meta.url);
const environment = readFileSync(environmentPath, 'utf8');
const url = environment.match(/supabaseUrl:\s*'([^']+)'/)[1];
const key = environment.match(/supabasePublishableKey:\s*'([^']+)'/)[1];
// Depuis le script 014, il faut être connecté : le compte est lu dans les variables
// d'environnement TASTIMII_EMAIL et TASTIMII_PASSWORD, que Corentin ou Marine renseignent
// eux-mêmes dans leur terminal (ne jamais écrire le mot de passe dans un fichier ou dans le chat).
let accessToken = key;
if (process.env.TASTIMII_EMAIL && process.env.TASTIMII_PASSWORD) {
  const signInResponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.TASTIMII_EMAIL,
      password: process.env.TASTIMII_PASSWORD,
    }),
  });
  if (!signInResponse.ok) {
    throw new Error(`Connexion refusée (${signInResponse.status}) : vérifier TASTIMII_EMAIL et TASTIMII_PASSWORD`);
  }
  accessToken = (await signInResponse.json()).access_token;
}
const headers = {
  apikey: key,
  Authorization: `Bearer ${accessToken}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

async function request(method, path, body) {
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} → ${response.status} ${text}`);
  }
  return text.length > 0 ? JSON.parse(text) : null;
}

const normalize = (name) => name.trim().toLocaleLowerCase('fr');

const types = await request('GET', 'ingredient_family?select=id,name,emoji&order=name');
const ingredients = await request(
  'GET',
  'ingredient?select=id,name,default_unit,is_usually_at_home,family_id&order=name',
);
const tags = await request('GET', 'tag?select=id,name,category&order=category,name');

if (process.argv[2] === '--catalogue') {
  const typeNameById = new Map(types.map((type) => [type.id, type.name]));
  console.log('TYPES :', types.map((type) => `${type.emoji} ${type.name}`).join(' | '));
  console.log('TAGS :');
  for (const category of ['type_de_plat', 'saison', 'envie']) {
    const names = tags.filter((tag) => tag.category === category).map((tag) => tag.name);
    console.log(`  ${category} : ${names.join(', ')}`);
  }
  console.log(`INGRÉDIENTS (${ingredients.length}) — nom | unité habituelle | type | maison :`);
  for (const ingredient of ingredients) {
    const home = ingredient.is_usually_at_home ? 'maison' : '';
    console.log(
      `  ${ingredient.name} | ${ingredient.default_unit} | ${typeNameById.get(ingredient.family_id)} | ${home}`,
    );
  }
  const recipes = await request('GET', 'recipe?select=title&order=title');
  console.log(`RECETTES (${recipes.length}) : ${recipes.map((recipe) => recipe.title).join(' | ')}`);
  process.exit(0);
}

const definition = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const typeIdByName = new Map(types.map((type) => [normalize(type.name), type.id]));
const ingredientIdByName = new Map(
  ingredients.map((ingredient) => [normalize(ingredient.name), ingredient.id]),
);
const tagIdByName = new Map(tags.map((tag) => [normalize(tag.name), tag.id]));
const existingTitles = new Set(
  (await request('GET', 'recipe?select=title')).map((recipe) => normalize(recipe.title)),
);

async function ingredientIdFor(name) {
  const knownId = ingredientIdByName.get(normalize(name));
  if (knownId !== undefined) {
    return knownId;
  }
  const newIngredient = definition.newIngredients?.[name];
  if (newIngredient === undefined) {
    throw new Error(`Ingrédient inconnu et non décrit dans newIngredients : ${name}`);
  }
  const typeId = typeIdByName.get(normalize(newIngredient.type));
  if (typeId === undefined) {
    throw new Error(`Type inconnu : ${newIngredient.type}`);
  }
  const [created] = await request('POST', 'ingredient?select=id', {
    name,
    family_id: typeId,
    default_unit: newIngredient.unit,
    is_usually_at_home: newIngredient.home,
  });
  ingredientIdByName.set(normalize(name), created.id);
  console.log(`  + ingrédient créé : ${name} (${newIngredient.type})`);
  return created.id;
}

for (const recipe of definition.recipes) {
  if (existingTitles.has(normalize(recipe.title))) {
    console.log(`= déjà présente, sautée : ${recipe.title}`);
    continue;
  }
  const tagIds = recipe.tags.map((tagName) => {
    const tagId = tagIdByName.get(normalize(tagName));
    if (tagId === undefined) {
      throw new Error(`Tag inconnu (ne pas le créer sans demander) : ${tagName}`);
    }
    return tagId;
  });
  const lines = [];
  for (const [name, quantity, unit] of recipe.lines) {
    lines.push({ ingredientId: await ingredientIdFor(name), quantity, unit });
  }
  const [created] = await request('POST', 'recipe?select=id', {
    title: recipe.title,
    base_servings: recipe.base_servings,
    preparation_minutes: recipe.preparation_minutes ?? null,
    cooking_minutes: recipe.cooking_minutes ?? null,
    origin: recipe.origin ?? '',
    description: recipe.description ?? '',
    preparation_steps: recipe.preparation_steps,
  });
  await request(
    'POST',
    'recipe_ingredient?select=position',
    lines.map((line, position) => ({
      recipe_id: created.id,
      ingredient_id: line.ingredientId,
      quantity: line.quantity,
      unit: line.unit,
      position,
    })),
  );
  if (tagIds.length > 0) {
    await request(
      'POST',
      'recipe_tag',
      tagIds.map((tagId) => ({ recipe_id: created.id, tag_id: tagId })),
    );
  }
  console.log(`✓ ${recipe.title} : ${lines.length} ingrédients, ${tagIds.length} tags (${created.id})`);
}
