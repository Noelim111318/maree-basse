/* Marée basse — service worker.
 * Toute la logique (precache tolerant, network-first, purge, cache runtime)
 * est dans engine/sw-core.js. Ici on declare juste l'identite du cache et la
 * liste des fichiers de la coque.
 *
 * >>> A chaque livraison : ./tools/bump-version.sh vX.Y.Z
 *     (bumpe APP_VERSION ici + index.html + app.js + manifest.json d'un coup)
 *     puis ajoute tout nouveau fichier statique a APP_SHELL ci-dessous.
 */
self.APP_SLUG = 'maree-basse';
self.APP_VERSION = 'v1.0.1';

self.APP_SHELL = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './data.js',
  './game.js',
  './art.js',
  './son.js',
  './fonts/jersey-15.woff2',
  './fonts/pixelify-700.woff2',
  './fonts/OFL-jersey.txt',
  './fonts/OFL-pixelify.txt',
  './manifest.json',
  './diag.html',
  './favicon.ico',
  './engine/engine.js',
  './engine/diag.js',
  './engine/engine.css',
  './engine/sw-core.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png'
];

self.APP_SHELL_SKIP = ['./tests/', './docs/'];
importScripts('./engine/sw-core.js');
