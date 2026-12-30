# QuickSchool Repas — userscript

Userscript (Violentmonkey / Tampermonkey) pour la page de gestion des repas de Quickschool (`https://quickschool.be/repasinfo-*`).

![Vue cartes](doc/01-vue-cartes.png)

## Ce qu'il fait

- **Vue propre** : remplace la liste de mini-tableaux par des cartes *semaine → jour → repas*, triées chronologiquement, avec un compteur de repas réservés et le total en € par semaine.
- **Un seul repas par jour** : les cases à cocher du site autorisent plusieurs choix le même midi ; le script impose un choix unique (cocher tartines puis potage remplace le premier) tout en restant synchronisé avec les vraies cases du formulaire (donc le bouton « Valider » du site fonctionne comme avant).
- **Interrupteur « Vue améliorée »** (pastille flottante en bas à droite, toujours accessible) pour revenir à la vue d'origine. L'état est mémorisé (`localStorage`, clé `qs-repas-enhanced`).
- **Import du menu cantine (PDF Sodexo)** : bouton « Importer menu PDF » → sélection locale du fichier → lecture par pdf.js → affichage en cartes semaine/jour (potage, plat, dessert, allergènes) + export JSON. **Rien n'est envoyé sur le réseau.** Parseur indépendant de la mise en page (validé sur 21 PDF réels, sept. 2024 → janv. 2027).
- **Info-bulle (i)** sur chaque jour de la vue cartes : au survol, affiche « Potage » et « Plat » du jour (issus du PDF importé).

### Aperçus

| Menu PDF importé | Info-bulle (i) | Import du fichier |
|---|---|---|
| ![Menu PDF](doc/02-menu-pdf.png) | ![Info-bulle](doc/03-info-bulle.png) | ![Import](doc/04-import.png) |

Le PDF à importer est celui envoyé chaque mois par l'école (`no-reply@quickschool.be`, objet « Menu … et réservations repas ») :

![Mail reçu](doc/05-mail.png)

## Installation

### Violentmonkey (Firefox, Chrome, Edge, Opera)

- Firefox : <https://addons.mozilla.org/firefox/addon/violentmonkey/>
- Chrome / Edge / Brave : <https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag>

Puis : ouvrir le tableau de bord Violentmonkey → **+** → **Installer depuis une URL** → coller

```
https://raw.githubusercontent.com/Hichiro6/quickschool-repas-userscript/main/quickschool-repas.user.js
```

Le script se met à jour tout seul au prochain chargement si le dépôt change (selon la config Violentmonkey).

### Tampermonkey (alternative)

- Firefox : <https://addons.mozilla.org/firefox/addon/tampermonkey/>
- Chrome : <https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo>

Même procédure : **Créer un nouveau script** → onglet « Utilitaire » → *Import from URL* → coller l'URL raw ci-dessus, ou coller directement le contenu de `quickschool-repas.user.js`.

## Dépendance

Le script charge `pdf.js` via `@require` depuis jsDelivr :

```
https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
```

Si ce CDN est indisponible pour toi, le script ne démarre pas ; il faut alors héberger `pdf.min.js` + `pdf.worker.min.js` localement et ajuster les deux URLs.

## Parseur du menu (fonctions pures)

Le bloc `/* ===== PARSER:BEGIN … PARSER:END ===== */` de `quickschool-repas.user.js` ne touche pas au DOM : il prend une liste de mots `{x0, x1, y0, t}` (extraits du PDF par pdf.js) et renvoie une ligne par jour de classe.

Aucune constante de mise en page n'est codée en dur :

- **colonnes** : bornes déduites des centres d'en-tête et du pas entre colonnes ;
- **semaines** : découpées sur l'écart de `y` entre les lignes d'en-tête ;
- **cellule** : regroupement des mots en lignes (±3 pt), puis segmentation contenu / allergènes par liste d'allergènes (céleri, gluten, blé, lait, œuf, poissons, soja, moutarde, sulfites, sésame, amandes…).

Testé sur 21 PDF réels (septembre 2024 → janvier 2027), qui couvrent 4 mises en page différentes (grille letter 5 semaines, grille A4 décalée, en-tête « lundi 2 février », blocs contenu/allergènes collés) : 19/21 parsés sans trou.

### Tests

```bash
node --test tests/parser.test.mjs
```

Les fixtures `tests/fixtures/*.words.json` sont des listes de mots `[x0, x1, y0, token]` extraites de vrais menus — pas de PDF dans le dépôt. Les tests extraient le bloc `PARSER:BEGIN/END` du userscript et vérifient le nombre de jours, l'ordre des dates et des valeurs exactes sur plusieurs mises en page.

## Limites connues

- La mise en page Sodexo peut changer (le PDF est un export Excel) : si les en-têtes de semaine ne sont plus reconnus, le parseur renvoie 0 jour et le script affiche « Aucun jour trouvé dans ce PDF ».
- Certains PDF contiennent des cellules dont le texte est collé sans espace (« Steak haché de bœuf poêléSauce au poivre rose… ») ou des lignes qui se chevauchent (Crème de volaille + Persil) : le texte est alors fusionné, sans moyen fiable de le recoller.
- Les allergènes peuvent être tronqués par les colonnes voisines sur certains jours.
- L'info-bulle ne s'affiche que pour les dates couvertes par le PDF importé.

## Licence

MIT.
