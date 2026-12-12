// Creates WebP variants of the published work previews for srcset.
// Run after adding or replacing a work image: node scripts/responsive-images.mjs
// Needs the cwebp command (brew install webp). The build only uses variants that exist.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, readCatalog } from './catalog.mjs';

export const RESPONSIVE_DIR = 'assets/responsive';
export const SMALL_WIDTH = 800;
export const variantUrls = image => {
  const name = path.basename(image.url).replace(/\.\w+$/, '');
  return { small: `/${RESPONSIVE_DIR}/${name}-${SMALL_WIDTH}.webp`, full: `/${RESPONSIVE_DIR}/${name}-full.webp` };
};

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'scripts/responsive-images.mjs')) {
  const { collection } = await readCatalog();
  await fs.mkdir(path.join(ROOT, RESPONSIVE_DIR), { recursive: true });
  const wanted = new Set();
  let made = 0;
  for (const work of collection.works.filter(w => w.published)) for (const image of work.images) {
    const source = path.join(ROOT, image.url.slice(1)), urls = variantUrls(image);
    for (const [kind, url] of Object.entries(urls)) {
      if (kind === 'small' && image.width <= SMALL_WIDTH) continue;
      const target = path.join(ROOT, url.slice(1));
      wanted.add(path.basename(target));
      const fresh = await fs.stat(target).then(async t => t.mtimeMs >= (await fs.stat(source)).mtimeMs, () => false);
      if (fresh) continue;
      execFileSync('cwebp', ['-quiet', '-q', kind === 'small' ? '80' : '84', '-metadata', 'none', ...(kind === 'small' ? ['-resize', String(SMALL_WIDTH), '0'] : []), source, '-o', target]);
      made++;
    }
  }
  for (const name of await fs.readdir(path.join(ROOT, RESPONSIVE_DIR))) if (!wanted.has(name)) await fs.rm(path.join(ROOT, RESPONSIVE_DIR, name));
  console.log(`responsive images: ${made} created, ${wanted.size} in use`);
}
