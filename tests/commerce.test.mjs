import test from 'node:test';
import assert from 'node:assert/strict';
import { readShop, validateShop, printOffers } from '../scripts/commerce.mjs';
import { readCatalog, validateCatalog } from '../scripts/catalog.mjs';
import { syncStripe } from '../scripts/stripe-links.mjs';
import { editionAmount, validateEdition } from '../functions/_lib/edition-policy.js';

test('全サイズ共通10部＋AP2部、段階価格が管理設定・プレビュー・実行予定で一致する',async()=>{
  const s=await readShop(),{collection}=await readCatalog();
  assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(n=>editionAmount(s.edition,n)),[98000,98000,98000,98000,135000,135000,135000,135000,180000,180000]);
  assert.equal(s.edition.artistProofs,2);
  for(const w of collection.works){const offers=printOffers(s,w);assert.deepEqual(offers.map(v=>v.amount),[98000,98000,98000]);assert.ok(offers.every(v=>v.editionLimit===10&&!v.checkoutUrl));}
  const plan=await syncStripe();assert.equal(plan.plan.find(p=>p.workId==='conjure').editionLimit,10);
  assert.equal(printOffers(s,collection.works.find(w=>w.id==='a-brief-reign'))[0].amount,98000);
});
test('制作条件未定の本番受付・欠けた価格帯・旧サイズ別枠と旧Payment Linksを拒否する',async()=>{
  const s=await readShop(),{gallery,collection}=await readCatalog();assert.throws(()=>validateShop({...s,status:'live'}));
  for(const change of [e=>e.tiers[1].from=2,e=>e.tiers[0].amount=0,e=>e.tiers[1].amount=90000,e=>e.limit=6,e=>e.artistProofs=-1]){const e=structuredClone(s.edition);change(e);assert.throws(()=>validateEdition(e));}
  for(const key of ['prices','editionLimits','stripe','checkoutUrl']){const c=structuredClone(collection);c.works[0].sale[key]={};assert.throws(()=>validateCatalog(gallery,c));}
  await assert.rejects(syncStripe({apply:true}),/Payment Links/);
});
test('本番受付には配送・重量・連絡先・返品交換・支払期限が必要で、未確認インボイスを登録済みにできない',async()=>{
 const s=await readShop();s.status='live';for(const k of Object.keys(s.specification))s.specification[k]='確認済み';Object.assign(s.seller,{address:'テスト住所',phone:'0000000000',returns:'テスト条件'});s.shipping.amount=0;validateShop(s);
 s.specification.damage='';assert.throws(()=>validateShop(s));s.specification.damage='確認済み';s.invoiceStatus='registered';assert.throws(()=>validateShop(s));
});
