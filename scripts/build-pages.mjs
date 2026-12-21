// Builds public/*.html from src/pages/*.html. Run: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { page, headTags, ICONS } from '../lib/layout.js';
import { DEFAULT_CONTENT } from '../lib/defaults.js';
import { escapeHtml as esc } from '../lib/util.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const partial = (n) => readFileSync(join(root, 'src/partials', n), 'utf8');
const c = { ...DEFAULT_CONTENT };
c.phoneTel = String(c.phone).replace(/[^\d+]/g, '');
const values = {};
for (const [k, v] of Object.entries(c)) values[k] = esc(v);
values.aboutValuesList = String(c.aboutValues).split('\n').filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('');

function fill(html) {
  return html
    .replace(/\{\{inquiry_form\}\}/g, () => fill(partial('inquiry-form.html')))
    .replace(/\{\{icon:(\w+)\}\}/g, (_, n) => ICONS[n] || '')
    .replace(/\{\{c\.(\w+)\}\}/g, (_, k) => values[k] ?? '')
    .replace(/\{\{year\}\}/g, String(new Date().getFullYear()));
}

for (const f of readdirSync(join(root, 'src/pages')).filter((x) => x.endsWith('.html'))) {
  const raw = readFileSync(join(root, 'src/pages', f), 'utf8');
  const m = raw.match(/^<!--(\{.*?\})-->\s*/s);
  if (!m) throw new Error(`${f}: missing meta comment`);
  const meta = JSON.parse(m[1]);
  const body = fill(raw.slice(m[0].length));
  const head = headTags({ title: meta.title, description: meta.description, path: meta.path, content: c });
  writeFileSync(join(root, 'public', meta.file), page({ head, active: meta.active, body, pageKey: meta.pageKey, content: c }));
  console.log('built', meta.file);
}
