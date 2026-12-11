// Checks the pamphlets (print/out/*.pdf): each page's size is the trimmed size plus 3 mm of bleed, and
// its QR code, read back from a rendering of the PDF (pdftoppm), is the site's address. Reads only.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const SITE = 'https://advocate.manzill.com/';
const OUT = new URL('./out/', import.meta.url).pathname;
const PIECES = { 'advocate-a4.pdf': [210, 297, 2], 'advocate-pole-12x36.pdf': [304.8, 914.4, 1], 'advocate-a5.pdf': [148, 210, 1] };
const MM = 72 / 25.4;
let failed = 0;

for (const [file, [w, h, pages]] of Object.entries(PIECES)) {
  const path = join(OUT, file);
  const info = execFileSync('pdfinfo', [path]).toString();
  const [, pw, ph] = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info);
  const n = Number(/Pages:\s+(\d+)/.exec(info)[1]);
  const size = Math.abs(pw - (w + 6) * MM) < 1.5 && Math.abs(ph - (h + 6) * MM) < 1.5 && n === pages;
  const dir = mkdtempSync(join(tmpdir(), 'qr-'));
  execFileSync('pdftoppm', ['-r', file.includes('pole') ? '40' : '110', '-png', path, join(dir, 'p')]);
  const codes = readdirSync(dir).map((f) => {
    const png = PNG.sync.read(readFileSync(join(dir, f)));
    return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
  });
  const qr = codes.every((c) => c === SITE);
  console.log(`${qr && size ? 'ok  ' : 'FAIL'} ${file}: ${n} page(s), ${(pw / MM).toFixed(1)} × ${(ph / MM).toFixed(1)} mm, QR ${JSON.stringify(codes)}`);
  if (!qr || !size) failed++;
}
process.exit(failed ? 1 : 0);
