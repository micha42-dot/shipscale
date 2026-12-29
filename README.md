# ShipScale

[Open ShipScale](https://micha42-dot.github.io/shipscale/) · [Explore the Kelvin Enterprise over Munich](https://micha42-dot.github.io/shipscale/#ship=enterprise-kelvin&place=Marienplatz%2C+Munich)

[USS Voyager](https://micha42-dot.github.io/shipscale/#ship=voyager) · [USS Cerritos](https://micha42-dot.github.io/shipscale/#ship=cerritos)

Place a fictional spacecraft over a real location at 1:1 scale. Switch between a 3D view and a flat footprint, adjust transparency, measure distances and compare the ship with nearby buildings.

The models are schematic. Each entry in the ship library links to a source and marks estimated dimensions.

On a phone, use **Browse ships** and **Projection** below the map. Pinch to zoom, turn two fingers to rotate, or adjust the tilt in **Map layers**. Tap the info icon next to a ship to rotate its model independently and inspect its front, side and top views.

## Run locally

Use Node.js 24. All browser libraries are bundled, so you can start the app without installing packages.

```sh
node server.mjs
```

Open [http://localhost:4173/](http://localhost:4173/). Set the `PORT` environment variable to use a different port.

## Test and build

```sh
node --test
node build.mjs
```

The build recreates `dist/` with the static app, ship catalog, models, map assets, browser libraries and license files. Keep source files outside that directory. The equivalent npm commands are `npm start`, `npm test` and `npm run build`.

## Checking model proportions

The models use local coordinates with the bow facing negative Z and the upper decks facing positive Y. The renderer fits each model to its catalog dimensions. To catch distorted shapes, the tests also compare the scale factors on all three axes and measure features on the fitted geometry. The largest scale factor must be less than 1.08 times the smallest. This limit controls stretching during rendering. It does not measure accuracy against a studio model.

The Star Trek profile checks use approximate proportions from [Ex Astris Scientia](https://www.ex-astris-scientia.org/schematics.htm), including the [Crossfield plan view](https://www.ex-astris-scientia.org/schematics/dis-crossfield-top.jpg), [Klingon ships](https://www.ex-astris-scientia.org/schematics/klingon_ships.htm) and [Romulan ships](https://www.ex-astris-scientia.org/schematics/romulan_ships.htm). The [Ha’tak](https://stargate-wiki.de/wiki/Ha%27tak) uses the 450 m pyramid base edges from the 2020 concept drawing. The [Sulaco](https://fr.wikipedia.org/wiki/USS_Sulaco) has four main engines. Where a reference gives only overall dimensions, the shapes and positions of individual parts are approximate.

The [Intrepid multi-view drawings](https://www.ex-astris-scientia.org/scans/intrepid1.htm) show Voyager at impulse with lowered pylons. The shuttlebay extends aft of both nacelles. The [California-class profile](https://www.ex-astris-scientia.org/schematics/low_federation.htm) and [length estimate discussion](https://www.ex-astris-scientia.org/articles/scaling-issues.htm#cerritos) informed the model of the Cerritos. Its beam, height and lateral engine spacing are approximate.

## Deploy to GitHub Pages

1. Push the project to the `main` branch of a GitHub repository. Include [the Pages workflow](.github/workflows/pages.yml). GitHub builds the site from source, so leave `dist/` out of Git.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions → GitHub Pages → Run workflow**, select `main` and run it. The deployment job provides the published URL.

Subsequent pushes to `main` test, build and deploy the site automatically. Pull requests only run tests and build the site.

The app uses relative paths and stores shared views in the URL fragment. It works at both `https://OWNER.github.io/REPOSITORY/` and the domain root. No routing rules or server process are needed on Pages.

## Maps and privacy

The central Munich aerial image and four nearby building tiles are bundled. Other map areas, street tiles and address searches rely on external services. Search providers receive submitted queries. Location access requires browser permission. Shared links include the selected place and coordinates.

Map credits and source links are available in the app. Keep the attribution and the license files in `assets/` and `vendor/` when hosting the site.
