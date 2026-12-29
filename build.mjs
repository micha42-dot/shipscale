import { cpSync, mkdirSync, rmSync } from 'node:fs';

// Keep the app's relative URLs and folder layout on GitHub project sites.
const files = [
  'index.html', 'style.css',
  'app.js', 'dialogs.js', 'geo.js', 'map.js', 'model.js', 'overlays.js', 'view.js',
  'assets', 'data', 'models', 'vendor'
];
const output = new URL('./dist/', import.meta.url);
rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const file of files) {
  cpSync(new URL(file, import.meta.url), new URL(file, output), { recursive: true });
}
console.log('ShipScale is ready in dist/');
