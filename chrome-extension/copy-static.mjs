import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

for (const file of ['manifest.json', 'popup.html', 'popup.css']) {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
}

const iconsSrc = path.join(root, 'icons');
const iconsDist = path.join(dist, 'icons');
if (fs.existsSync(iconsSrc)) {
  fs.mkdirSync(iconsDist, { recursive: true });
  for (const icon of fs.readdirSync(iconsSrc)) {
    fs.copyFileSync(path.join(iconsSrc, icon), path.join(iconsDist, icon));
  }
}

console.log('Copied Chrome extension static assets to dist/');
