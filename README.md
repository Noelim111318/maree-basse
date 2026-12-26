# Marée basse

Un jeu d'aventure « pointer et toucher » à l'ancienne, original, en français. Cette nuit, la mer est partie de l'île d'Ormelune, et elle n'est pas revenue. Une apprentie gardienne, un crabe très à cheval sur la politesse et un phoque magicien dont les sorts marchent à l'envers partent réveiller les trois cloches. PWA installable et hors-ligne, sans build, construite sur **pwa-engine**.

- 9 lieux, dessinés à marée basse et à marée haute, une carte de l'île, 18 objectifs, 3 personnages à jouer. Ni combat, ni mort, ni impasse.
- Au doigt ou à la souris, en paysage (conseillé) ou en portrait.

## Jouer
Toucher le sol pour marcher, une chose pour voir les actions, un objet du sac puis une chose pour les combiner. Les portraits changent de personnage : chacun a ses propres actions. La carte mène d'un lieu à l'autre. Après la première cloche, le bouton en forme de vague fait monter ou descendre l'eau. L'œil montre tout ce qui est interactif, le carnet donne des indices.

## Modifier l'histoire
Tout est dans `data.js` : lieux, objets, répliques, indices. Conception et solution (attention, ça dévoile tout) : `docs/conception.md`.
Après chaque modification : `node --test tests/*.test.js` (joue la solution, puis finit 400 parties commencées au hasard).

## Lancer en local

Un service worker exige http:// (pas file://) :

```
python3 -m http.server 8000
# puis http://localhost:8000
```


## Structure

| Fichier | Role |
|---|---|
| `index.html` | coque + ecrans (`#screen-home`, `#screen-play`, `#screen-done`) |
| `data.js` | **tout le contenu editable** (`window.APP_DATA`) |
| `game.js` | regles du jeu, sans affichage |
| `art.js` | decors, personnages et icones dessines par le code |
| `son.js` | musique et bruitages synthetises |
| `app.js` | ecran, doigt, bulles ; appelle `AppEngine.boot(...)` |
| `app.css` | `@import "engine/engine.css"` + couleurs et styles de l'app |
| `manifest.json` | metadonnees PWA |
| `service-worker.js` | declare `APP_SLUG` + `APP_VERSION` + `APP_SHELL`, importe `engine/sw-core.js` |
| `engine/` | le moteur, **copie** depuis toolbox/pwa-engine (ne pas editer ici) |
| `engine/.version` | version du moteur vendore (ecrite par new-app.sh / sync-engine.sh) |
| `theme/` | theme tout fait, s'il y en a un (pose par `set-look.sh`, ne pas editer ici) |
| `icons/` | icones de l'appli |
| `fonts/` | Jersey 15 et Pixelify Sans, licence OFL |

## Langue

`<html lang/dir>` et `manifest.json` prennent la valeur passee a la creation
(`APP_LANG="en" ./tools/new-app.sh …`, defaut `fr`, `dir=rtl` pour ar/he/fa/ur).
Les textes du moteur (serie, semaine, aide iOS) restent FR : pour une autre
langue, `AppEngine.boot({ strings: { … } })` — cles dans `engine/README.md`.

## Aller plus loin (manifest)

`shortcuts` (actions au appui long sur l'icone) et `screenshots` (fiche
d'installation enrichie sur Android) ne sont pas dans le template : ajoute-les
a `manifest.json` quand l'app a des ecrans stables, p.ex.

```json
"shortcuts": [
  { "name": "Nouvelle partie", "url": "./index.html#play" }
],
"screenshots": [
  { "src": "screenshots/home.png", "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow" }
]
```

## Livrer une nouvelle version

1. `./tools/bump-version.sh vX.Y.Z` — bumpe la version dans `index.html`,
   `app.js`, `service-worker.js`, `manifest.json` d'un coup.
2. Ajoute tout nouveau fichier statique a `APP_SHELL` dans `service-worker.js`.
3. `./tools/check-app.sh --compat HEAD` — versions, fichiers hors-ligne, identifiants.
4. Deploie. Les clients se mettent a jour tout seuls, quand l'accueil est affiche
   (`updateWhen: true` dans `app.js`), jamais en pleine partie.

## Mettre a jour le moteur

Depuis `toolbox/pwa-engine/` :

```
./tools/sync-engine.sh <chemin-vers>/hotel-des-trois-minuits
```

puis `./tools/bump-version.sh vX.Y.Z` ici (le cache SW inclut `engine/*`).

## API du moteur

Voir `engine/README.md`.
