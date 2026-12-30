# QuickSchool Repas — userscript

Userscript (Violentmonkey / Tampermonkey) pour la page de gestion des repas de Quickschool (`https://quickschool.be/repasinfo-*`).

![Vue cartes](doc/01-vue-cartes.png)

## Ce qu'il fait

- **Vue propre** : remplace la liste de mini-tableaux par des cartes *semaine → jour → repas*, triées chronologiquement, avec un compteur de repas réservés et le total en € par semaine.
- **Un seul repas par jour** : les cases à cocher du site autorisent plusieurs choix le même midi ; le script impose un choix unique (cocher tartines puis potage remplace le premier) tout en restant synchronisé avec les vraies cases du formulaire (donc le bouton « Valider » du site fonctionne comme avant).
- **Interrupteur « Vue améliorée »** (pastille flottante en bas à droite, toujours accessible) pour revenir à la vue d'origine. L'état est mémorisé (`localStorage`, clé `qs-repas-enhanced`).
- **Import du menu cantine (PDF Sodexo)** : bouton « Importer menu PDF » → sélection locale du fichier → lecture par pdf.js → affichage en cartes semaine/jour (potage, plat, dessert, allergènes) + export JSON. **Rien n'est envoyé sur le réseau.**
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

## Limites connues

- Le parseur du menu repose sur la mise en page Excel du PDF Sodexo (5 colonnes lun→ven, 5 bandes horizontales). Si la mise en page change, il faut retoucher les bornes (voir les constantes `10 / 18 / 50 / 63.5 / 70` et `SIDEBAR_X = 610` dans le code).
- Les allergènes peuvent être tronqués par les colonnes voisines sur certains jours.
- L'info-bulle ne s'affiche que pour les dates couvertes par le PDF importé.

## Licence

MIT.
