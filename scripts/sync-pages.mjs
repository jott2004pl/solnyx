import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const docsDir = path.join(rootDir, 'docs');
const preserveFiles = new Set(['privacy-policy.html']);

if (!fs.existsSync(distDir)) {
  throw new Error(`Missing dist directory at ${distDir}. Run vite build first.`);
}

fs.mkdirSync(docsDir, { recursive: true });

// Remove previous build artifacts in docs/ while preserving privacy-policy.html
for (const entry of fs.readdirSync(docsDir)) {
  if (preserveFiles.has(entry)) continue;
  fs.rmSync(path.join(docsDir, entry), { recursive: true, force: true });
}

// Copy fresh dist/ contents into docs/
for (const entry of fs.readdirSync(distDir)) {
  if (preserveFiles.has(entry)) continue;
  fs.cpSync(path.join(distDir, entry), path.join(docsDir, entry), { recursive: true });
}

// Ensure GitHub Pages serves static files cleanly without Jekyll processing
fs.writeFileSync(path.join(docsDir, '.nojekyll'), '', 'utf8');

console.log('Synced dist/ into docs/ (preserved privacy-policy.html, wrote .nojekyll).');
