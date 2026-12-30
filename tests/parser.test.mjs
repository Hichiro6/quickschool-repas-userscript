// Tests du parseur de menu Sodexo (bloc PARSER:BEGIN…PARSER:END du userscript).
// Exécution : node --test tests/
//
// Les fixtures sont des listes de mots extraits du PDF par pdf.js
// ([x0, x1, y0, token]) : pas besoin de pdfjs ni des PDF pour tester la géométrie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

function loadParser() {
  const src = fs.readFileSync(path.join(root, 'quickschool-repas.user.js'), 'utf8');
  const a = src.indexOf('/* ===== PARSER:BEGIN');
  const b = src.indexOf('/* ===== PARSER:END ===== */');
  assert.ok(a > 0 && b > a, 'bloc PARSER:BEGIN/END introuvable dans le userscript');
  const block = src.slice(a, b);
  const preamble = `
    const norm = s => (s || '').replace(/\\s+/g, ' ').trim();
    const MONTHS = { janvier: 1, 'février': 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6,
      juillet: 7, 'août': 8, aout: 8, septembre: 9, octobre: 10, novembre: 11,
      'décembre': 12, decembre: 12 };
  `;
  const mod = new Function(preamble + block + '\nreturn { parseMenu, findHeaders, splitWeeks, groupLines, sanitize, isAllergenLine };');
  return mod();
}

const { parseMenu } = loadParser();

function loadWords(name) {
  const raw = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', name), 'utf8'));
  return raw.map(([x0, x1, y0, t]) => ({ x0, x1, y0, t }));
}

const fixtures = fs.readdirSync(path.join(here, 'fixtures')).filter(f => f.endsWith('.words.json'));

const EXPECTED_DAYS = {
  'janvier-2027.words.json': 25,
  'fevrier-2026.words.json': 10,
  'decembre-2025.words.json': 25,
  'novembre-2026.words.json': 25,
  'septembre-2025.words.json': 25,
};

test('chaque fixture produit le bon nombre de jours, triés et datés', () => {
  assert.ok(fixtures.length >= 5, 'au moins 5 fixtures attendues');
  for (const fx of fixtures) {
    const rows = parseMenu(loadWords(fx));
    assert.equal(rows.length, EXPECTED_DAYS[fx], `${fx}: ${rows.length} jours`);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i - 1].date < rows[i].date, `${fx}: dates non triées`);
    }
    for (const r of rows) {
      assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/, `${fx}: date invalide ${r.date}`);
    }
  }
});

test('janvier 2027 : valeurs exactes du 7 janvier', () => {
  const rows = parseMenu(loadWords('janvier-2027.words.json'));
  const r = rows.find(x => x.date === '2027-01-07');
  assert.deepEqual(r, {
    date: '2027-01-07',
    soup: 'Bouillon de volaille',
    soup_allergens: 'Céleri',
    main: 'Saucisse de campagne Jus de viande Chou rouge aux pommes * Pommes de terre nature',
    main_allergens: 'Céleri, Gluten, (blé), Lait, Oeuf',
    dessert: 'Pudding à la vanille',
    dessert_allergens: '(amandes), Lait, Sulfites',
  });
});

test('janvier 2027 : 1er janvier (jour férié) sans contenu', () => {
  const rows = parseMenu(loadWords('janvier-2027.words.json'));
  const r = rows.find(x => x.date === '2027-01-01');
  assert.ok(r, 'le 1er janvier doit être présent');
  assert.equal(r.soup, '');
  assert.equal(r.main, '');
  assert.equal(r.dessert, '');
});

test('février 2026 (mise en page alternative, en-tête « lundi 2 février »)', () => {
  const rows = parseMenu(loadWords('fevrier-2026.words.json'));
  assert.equal(rows.length, 10, '2 semaines visibles dans ce PDF');
  const r = rows.find(x => x.date === '2026-02-02');
  assert.equal(r.soup, 'Potage aux poireaux');
  assert.match(r.main, /Spaghetti complet/);
  assert.equal(r.dessert, 'Fruit frais de saison');
});

test('décembre 2025 (A4, colonnes décalées)', () => {
  const rows = parseMenu(loadWords('decembre-2025.words.json'));
  assert.equal(rows.length, 25);
  const r = rows.find(x => x.date === '2025-12-01');
  assert.equal(r.soup, 'Potage aux épinards');
  assert.match(r.main, /Beignets de poisson/);
  assert.equal(r.dessert, 'Fruit frais de saison');
});

test('novembre 2026 : semaine complète, allergènes séparés du contenu', () => {
  const rows = parseMenu(loadWords('novembre-2026.words.json'));
  assert.equal(rows.length, 25);
  const r = rows.find(x => x.date === '2026-11-02');
  assert.equal(r.soup, 'Potage aux légumes verts');
  assert.equal(r.main, 'Macaroni au quorn (brocoli, poireau, champignon) (v)');
  assert.equal(r.dessert, 'Fromage blanc demi-écrémé aux fruits');
  assert.equal(r.main_allergens, 'Céleri, Gluten, (blé), Lait, Oeuf');
});

test('septembre 2025 : potage + plat + dessert', () => {
  const rows = parseMenu(loadWords('septembre-2025.words.json'));
  assert.equal(rows.length, 25);
  const r = rows.find(x => x.date === '2025-09-01');
  assert.equal(r.soup, 'Potage aux lentilles blondes');
  assert.match(r.main, /Cordon bleu de porc sauté/);
  assert.equal(r.dessert, 'Fruit frais de saison');
});
