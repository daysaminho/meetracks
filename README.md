# MeeTracks

Le studio de MeeTunes : enregistre ta voix, pose sur une instru, fais un beat, exporte. Dans le navigateur ou en logiciel Windows.

## Ce qu'il y a dans le dépôt
- `site/index.html` : la page d'accueil du site.
- `site/studio/` : le studio (HTML, CSS et JavaScript, sans étape de construction).
- `logiciel/` : ce qui sert à fabriquer l'installateur Windows. L'installateur se télécharge dans les [versions](https://github.com/daysaminho/meetracks/releases).
- `local/` : pour lancer le studio sur son PC avec Node (`node local/serveur.mjs`).

## Mettre en ligne avec Vercel
Importer le dépôt, ne rien changer, cliquer sur Deploy. `vercel.json` contient déjà tous les réglages.

## Refaire l'installateur
Dans `logiciel/` :
1. Copier `site/studio` ici sous le nom `app`.
2. `npm install`
3. `npx electron-builder --win dir --x64 --publish never`
4. `makensis installateur.nsi` (NSIS 3) crée `sortie/Installer-MeeTracks.exe`.
5. Le joindre à une nouvelle version sur GitHub, avec exactement ce nom : le bouton du site pointe dessus.

Le numéro de version se change dans `package.json` et `installateur.nsi`.

## Vie privée
Les projets et les enregistrements restent sur l'appareil. Rien n'est envoyé.

## Composants externes
- MP3 : LAME via [lamejs](https://www.npmjs.com/package/@breezystack/lamejs), licence LGPL-3.0, [lame.sourceforge.net](https://lame.sourceforge.net).
- Polices Sora et Unbounded, licence OFL (textes dans `site/fonts`).
- Logiciel Windows : Electron, licence MIT.
