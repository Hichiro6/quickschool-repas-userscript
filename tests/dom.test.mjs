// Test d'intégration DOM : charge le userscript complet dans jsdom sur deux
// extraits réels de la page QuickSchool (repas clôturés en <font class="pl-4">,
// repas encore réservables en <label class="pl-4" for="jr…">).
//
// jsdom n'est pas une dépendance obligatoire : sans `npm install`, le test est
// ignoré (le parseur reste couvert par tests/parser.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch { /* test ignoré */ }

const loadPage = (fragment) => {
  const page = `<!DOCTYPE html><html><head><title>t</title></head><body>${fragment}</body></html>`;
  const dom = new JSDOM(page, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://quickschool.be/repasinfo-710' });
  const w = dom.window;
  w.alert = () => {};
  w.eval(fs.readFileSync(path.join(root, 'quickschool-repas.user.js'), 'utf8'));
  return w.document;
};

test('repas encore réservables (marquage <label class="pl-4/pl-10">)', { skip: !JSDOM && 'jsdom non installé (npm install)' }, () => {
  const doc = loadPage(fs.readFileSync(path.join(here, 'fixtures/dom/dom-modifiable.html'), 'utf8'));
  assert.equal(doc.querySelectorAll('section.qsc').length, 1, 'section vue améliorée');
  assert.equal(doc.querySelectorAll('.qsc-day').length, 3, '3 jours');
  assert.equal(doc.querySelectorAll('.qsc-meal').length, 9, '9 repas');
  const first = doc.querySelector('.qsc-day');
  assert.match(first.textContent, /Tartines/);
  assert.match(first.textContent, /Potage/);
  assert.match(first.textContent, /0,50 €/);
});

test('repas clôturés (marquage <font class="pl-4">', { skip: !JSDOM && 'jsdom non installé (npm install)' }, () => {
  const doc = loadPage(fs.readFileSync(path.join(here, 'fixtures/dom/dom-clos.html'), 'utf8'));
  assert.equal(doc.querySelectorAll('.qsc-day').length, 1);
  assert.equal(doc.querySelectorAll('.qsc-meal').length, 3);
  assert.match(doc.querySelector('section.qsc').textContent, /Semaine du 4 janvier au 10 janvier 2027/);
  assert.match(doc.querySelector('section.qsc').textContent, /réservé/);
});
