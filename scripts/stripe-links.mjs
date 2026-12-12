import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readCatalog } from './catalog.mjs';
import { readShop, missingTerms, yen } from './commerce.mjs';
export async function syncStripe({ apply = false } = {}) {
  if (apply) throw new Error('Payment Linksの作成は廃止しました。全サイズ共有の限定台帳を使うCheckout Sessionsへ移行しています。docs/edition-operations.mdを確認してください。');
  const { collection } = await readCatalog(), shop = await readShop();
  return { plan: collection.works.filter(w => w.published).map(w => ({ work: w.title, workId: w.id, editionLimit: shop.edition.limit, artistProofs: shop.edition.artistProofs, sizes: shop.variants.map(v => v.label), tiers: shop.edition.tiers })), missing: missingTerms(shop), message: '設定確認のみ。Stripe APIの変更・決済は行いません。' };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) syncStripe({ apply: process.argv.includes('--apply') }).then(r => {
  for (const p of r.plan) console.log(`${p.work}: 全サイズ合計${p.editionLimit}部 + AP${p.artistProofs}部 / ${p.tiers.map(t => `#${t.from}–${t.to}: ${yen(t.amount)}`).join(' / ')}`);
  console.log(`未確定: ${r.missing.join(', ')}\n${r.message}`);
}).catch(e => { console.error(e.message); process.exitCode = 1; });
