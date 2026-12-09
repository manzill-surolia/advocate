// Copies each Act's official PDF (acts/<id>.json's source.pdf) to public/pdf/<id>.pdf, where every
// section page links to it. public/pdf/ is not committed: the PDFs live once, in source/.
// Run before `astro build` (the deploy workflow does).
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';

await mkdir('public/pdf', { recursive: true });
for (const file of (await readdir('acts')).filter((name) => name.endsWith('.json'))) {
  const act = JSON.parse(await readFile(`acts/${file}`, 'utf8'));
  await copyFile(act.source.pdf, `public/pdf/${act.id}.pdf`);
  console.log(`public/pdf/${act.id}.pdf ← ${act.source.pdf}`);
}
