import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { readJanMonitor, janMonitorPage } from '../scripts/render-jan-monitor.mjs';

test('AppsからJAN Monitorへ進めて、掲載素材と公開準備中の情報だけを配信する', async () => {
  const product = await readJanMonitor();
  const list = await fs.readFile(new URL('../dist/apps.html', import.meta.url), 'utf8');
  const html = await fs.readFile(new URL('../dist/apps/jan-monitor.html', import.meta.url), 'utf8');
  assert.ok(list.includes(`href="${product.route}"`));
  assert.ok(list.includes('href="/apps/pulsedeck"'));
  for (const text of [product.status.label, product.price.label, product.requirements]) assert.ok(html.includes(text));
  assert.ok(html.includes(`href="mailto:${product.contactEmail}?subject=`));
  assert.match(html, /href="\/apps" aria-current="page">Apps<\/a>/);
  assert.match(html, /canonical" href="https:\/\/janstudio.app\/apps\/jan-monitor"/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/画面を拡大して見る/g) || []).length, 3);
  assert.doesNotMatch(html, /href="[^\"]*(?:play.google.com|\/apps\/jan-monitor\/(?:privacy|support|terms))|aggregateRating|"Review"|"Offer"/);
  for (const image of Object.values(product.images)) await fs.access(new URL('../dist' + image.url, import.meta.url));
  for (const name of ['apps', 'jan-monitor']) await fs.access(new URL(`../dist/assets/css/${name}.css`, import.meta.url));
});

test('ストアURLの登録によってストア導線が現れ、製品情報の変更は本文と構造化データへ反映される', async () => {
  const product = await readJanMonitor();
  assert.doesNotMatch(janMonitorPage(product), /class="button primary monitor-store"/);
  const updated = structuredClone(product);
  // A fixture only: no request to, or publication of, this URL occurs.
  updated.storeUrl = 'https://play.google.com/store/apps/details?id=example.test.monitor';
  updated.status.label = 'Google Playで公開中';
  updated.operatingSystem = 'Android 11以上';
  updated.requirements = 'Android 11以上の検証用要件';
  const html = janMonitorPage(updated);
  assert.ok(html.includes(`href="${updated.storeUrl}"`));
  assert.ok(html.includes(updated.status.label));
  assert.ok(html.includes(`"operatingSystem":"${updated.operatingSystem}"`));
  assert.ok(html.includes(`"softwareRequirements":"${updated.requirements}"`));
  assert.doesNotMatch(html, /Google Play公開準備中/);
});
