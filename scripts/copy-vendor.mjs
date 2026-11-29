// Salin library ke folder vendor/ supaya aplikasi bisa jalan offline
// tanpa bergantung pada node_modules atau CDN.
import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vendor = join(root, 'vendor');

await mkdir(join(vendor, 'mermaid'), { recursive: true });

const files = [
  ['node_modules/markdown-it/dist/markdown-it.min.js', 'vendor/markdown-it.min.js'],
  ['node_modules/dompurify/dist/purify.min.js', 'vendor/purify.min.js'],
  ['node_modules/html2pdf.js/dist/html2pdf.bundle.min.js', 'vendor/html2pdf.bundle.min.js'],
  ['node_modules/mermaid/dist/mermaid.esm.min.mjs', 'vendor/mermaid/mermaid.esm.min.mjs'],
];

for (const [from, to] of files) {
  await cp(join(root, from), join(root, to));
  console.log(`copied: ${to}`);
}

await cp(join(root, 'node_modules/mermaid/dist/chunks'), join(vendor, 'mermaid/chunks'), {
  recursive: true,
});
console.log('copied: vendor/mermaid/chunks/');
