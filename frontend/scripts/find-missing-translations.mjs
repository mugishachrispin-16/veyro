import fs from 'fs';
import path from 'path';
import fr from '../src/i18n/dictionaries/fr.js';

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(jsx?|js)$/.test(entry.name)) files.push(full);
  }
})('src');

const keys = new Set();
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const regex = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  let match;
  while ((match = regex.exec(source))) {
    const key = match[2].replace(/\\(['"])/g, '$1').replace(/\\n/g, '\n');
    if (key.includes('${') || !key.trim()) continue;
    keys.add(key);
  }
}

const missing = [...keys].filter((key) => !(key in fr)).sort();
console.log(`${missing.length} missing of ${keys.size}`);
for (const key of missing) console.log(JSON.stringify(key));
