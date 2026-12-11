// The deploy's check of MODELS (wrangler.jsonc) against the Gemini API's model list for the key
// (`models.list`, saved by the workflow): prints the models that can generate text, and warns,
// as a GitHub annotation, for each id in MODELS that isn't among them. Never fails the deploy.
// Usage: node scripts/check-models.mjs models.json wrangler.jsonc
import { readFileSync } from 'node:fs';

const [listFile, configFile] = process.argv.slice(2);
const list = JSON.parse(readFileSync(listFile, 'utf8'));
if (!Array.isArray(list.models)) {
  console.log(`::warning::The Gemini model list didn't come back: ${JSON.stringify(list.error?.status ?? list).slice(0, 200)}`);
  process.exit(0);
}
const usable = list.models
  .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
  .map((m) => String(m.name).replace(/^models\//, ''))
  .sort();
console.log(`Models this key can call (${usable.length}):`);
for (const name of usable) console.log(`  ${name}`);

const models = /"MODELS"\s*:\s*"([^"]*)"/.exec(readFileSync(configFile, 'utf8'))?.[1] ?? '';
for (const id of models.split(',').map((m) => m.trim()).filter(Boolean)) {
  if (usable.includes(id)) console.log(`MODELS: ${id} ✓`);
  else console.log(`::warning::MODELS names "${id}", which this key's model list doesn't have: every question would fall through it.`);
}
