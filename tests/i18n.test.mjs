import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasJapanese, readLanguages, translator, localUrl } from '../scripts/i18n.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');
async function htmlFiles(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await htmlFiles(file));
    else if (entry.name.endsWith('.html')) out.push(file);
  }
  return out;
}

test('翻訳ページは日本語を残さず、各言語で全ページを出力する', async () => {
  const languages = await readLanguages(root);
  assert.ok(languages.some(l => l.lang === 'en'));
  const source = (await htmlFiles(dist)).filter(f => !languages.some(l => f.startsWith(path.join(dist, l.lang) + path.sep)) && !/(404|welcome-collector)\.html$/.test(f));
  for (const language of languages) {
    const files = await htmlFiles(path.join(dist, language.lang));
    assert.equal(files.length, source.length);
    for (const file of files) {
      const html = await fs.readFile(file, 'utf8'), body = html.replace(/<div class="lang-switch".*?<\/div>/, '');
      assert.ok(!hasJapanese(html), `${path.relative(dist, file)} に未翻訳の日本語があります`);
      assert.match(html, new RegExp(`<html lang="${language.lang}">`));
      assert.match(html, new RegExp(`og:locale" content="${language.locale}"`));
      assert.ok(!/href="\/(works|about|collecting|craftsmanship|for-business|private-viewing|legal)[/"#]/.test(body), `${path.relative(dist, file)} に日本語ページへの内部リンクがあります`);
      assert.match(html, new RegExp(`/assets/js/gallery\\.${language.lang}\\.js`));
    }
    const script = await fs.readFile(path.join(dist, `assets/js/gallery.${language.lang}.js`), 'utf8');
    assert.ok(!hasJapanese(script.split('\n').slice(1).join('\n')));
  }
});

test('各ページは自分自身を正規URLとし、全言語のhreflangと切り替えリンクを持つ', async () => {
  const languages = await readLanguages(root);
  const check = async (file, url, lang) => {
    const html = await fs.readFile(path.join(dist, file), 'utf8');
    assert.match(html, new RegExp(`<link rel="canonical" href="https://janstudio.app${url.replace(/[/.]/g, '\\$&')}">`));
    for (const l of ['ja', ...languages.map(x => x.lang), 'x-default']) assert.match(html, new RegExp(`<link rel="alternate" hreflang="${l}" href="https://janstudio\\.app/`));
    assert.match(html, new RegExp(`<div class="lang-switch"[^>]*>.*lang="${lang}" hreflang="${lang}" aria-current="true"`));
  };
  await check('works/conjure.html', '/works/conjure', 'ja');
  await check('index.html', '/', 'ja');
  for (const l of languages) {
    await check(`${l.lang}/works/conjure.html`, localUrl('/works/conjure', l), l.lang);
    await check(`${l.lang}/index.html`, localUrl('/', l), l.lang);
  }
  const english = await fs.readFile(path.join(dist, 'en/works/conjure.html'), 'utf8');
  assert.match(english, /"@id":"https:\/\/janstudio\.app\/about#itsuki-serikawa"/);
  assert.match(english, /"@id":"https:\/\/janstudio\.app\/#website"/);
  assert.match(english, /"@id":"https:\/\/janstudio\.app\/en\/works\/conjure#artwork"/);
  const sitemap = await fs.readFile(path.join(dist, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/janstudio\.app\/en\/works\/conjure<\/loc>/);
  assert.match(sitemap, /<xhtml:link rel="alternate" hreflang="en" href="https:\/\/janstudio\.app\/en\/"\/>/);
});

test('辞書は完全一致・パターン・入れ子の翻訳を解決し、未登録を報告する', () => {
  const { translate, missing } = translator({ strings: { '青': 'blue' }, patterns: [[/^(.+)の受賞$/s, 'Awards for $1'], [/^(.+)（(\d+)\/(\d+)）$/s, '$t1 ($2/$3)']] });
  assert.equal(translate(' 青 '), ' blue ');
  assert.equal(translate('Conjureの受賞'), 'Awards for Conjure');
  assert.equal(translate('青（1/2）'), 'blue (1/2)');
  assert.equal(translate('赤'), '赤');
  assert.deepEqual([...missing], ['赤']);
});
