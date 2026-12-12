// Builds translated copies of the Japanese pages from a per-language dictionary.
// The Japanese HTML stays the single source: every visible string, attribute,
// JSON-LD string and mail template is looked up in content/i18n/<lang>.json.
// A string without a translation stays Japanese and is reported as missing.
import fs from 'node:fs/promises';
import path from 'node:path';

export const SITE_ORIGIN = 'https://janstudio.app';
export const DEFAULT_LANG = { lang: 'ja', label: '日本語', locale: 'ja_JP', prefix: '' };
const JAPANESE = /[぀-ヿ㐀-鿿ｦ-ﾟ]/;
// The artist's name in Japanese and the switcher label are intentionally kept.
const KEPT = /糴川\s?樹|せりかわ\s?いつき|日本語/g;
export const hasJapanese = value => JAPANESE.test(String(value).replace(KEPT, ''));

const decode = value => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const encode = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function readLanguages(root) {
  const dir = path.join(root, 'content/i18n');
  const names = (await fs.readdir(dir).catch(() => [])).filter(name => /^[a-z]{2}(-[A-Za-z]{2,4})?\.json$/.test(name)).sort();
  const languages = [];
  for (const name of names) {
    const data = JSON.parse(await fs.readFile(path.join(dir, name), 'utf8'));
    const lang = name.replace(/\.json$/, '');
    languages.push({ lang, label: data.label, locale: data.locale, prefix: '/' + lang, strings: data.strings || {}, patterns: (data.patterns || []).map(([source, target]) => [new RegExp(source, 's'), target]), script: data.script || {} });
  }
  return languages;
}

export function translator(language) {
  const missing = new Set();
  const lookup = text => {
    if (Object.hasOwn(language.strings, text)) return language.strings[text];
    for (const [pattern, target] of language.patterns) {
      const match = text.match(pattern);
      if (!match) continue;
      let failed = false;
      // $1 inserts a capture as is; $t1 inserts its translation.
      const result = target.replace(/\$(t?)(\d)/g, (_, translate, index) => {
        const part = match[Number(index)] ?? '';
        if (!translate || !hasJapanese(part)) return part;
        const inner = lookup(part);
        if (inner === undefined) failed = true;
        return inner ?? part;
      });
      if (!failed) return result;
    }
    return undefined;
  };
  const translate = text => {
    const key = text.trim();
    if (!key || !hasJapanese(key)) return text;
    const found = lookup(key);
    if (found === undefined) { missing.add(key); return text; }
    return text.replace(key, () => found);
  };
  return { translate, missing };
}

export const localUrl = (url, language) => language.prefix + (url === '/' && language.prefix ? '/' : url);

function localizeHref(href, language, pageUrls) {
  if (href.startsWith(SITE_ORIGIN)) {
    const rest = href.slice(SITE_ORIGIN.length) || '/';
    const [pathname, tail = ''] = rest.split(/(?=[?#])/, 2);
    return pageUrls.has(pathname) ? SITE_ORIGIN + localUrl(pathname, language) + rest.slice(pathname.length) : href;
  }
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const pathname = href.split(/[?#]/)[0];
  return pageUrls.has(pathname) ? localUrl(pathname, language) + href.slice(pathname.length) : href;
}

function localizeMail(href, translate) {
  const [address, query = ''] = href.split('?');
  const params = query.split('&amp;').join('&').split('&').filter(Boolean).map(pair => {
    const [key, value = ''] = pair.split('=');
    return key + '=' + encodeURIComponent(translate(decodeURIComponent(value)));
  });
  return params.length ? address + '?' + params.join('&amp;') : address;
}

function localizeData(value, language, translate, pageUrls, key = '') {
  if (Array.isArray(value)) return value.map(item => localizeData(item, language, translate, pageUrls, key));
  if (value && typeof value === 'object') {
    const shared = typeof value['@id'] === 'string' && /#(website|organization)$/.test(value['@id']);
    return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, shared && name === 'url' ? child : localizeData(child, language, translate, pageUrls, name)]));
  }
  if (typeof value !== 'string') return value;
  if (key === 'inLanguage') return language.lang;
  // Names the artist is also known by stay as they are.
  if (key === 'alternateName') return value;
  // The site, the studio and the artist are one entity each in every language.
  if (key === '@id' && /#(website|organization|itsuki-serikawa)$/.test(value)) return value;
  if (value.startsWith(SITE_ORIGIN)) return localizeHref(value, language, pageUrls);
  return translate(value);
}

const TEXT_ATTRIBUTES = ['alt', 'aria-label', 'title', 'placeholder', 'content', 'data-size-label'];

export function localizePage(html, language, pageUrls) {
  const { translate, missing } = translator(language);
  const out = html.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]+>)/).map(token => {
    if (!token) return token;
    if (token.startsWith('<script')) {
      const match = token.match(/^(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)$/);
      if (!match) return token;
      const data = localizeData(JSON.parse(match[2]), language, translate, pageUrls);
      return match[1] + JSON.stringify(data).replace(/</g, '\\u003c') + match[3];
    }
    if (token.startsWith('<style') || token.startsWith('<!--') || token.startsWith('</')) return token;
    if (token.startsWith('<')) {
      let tag = token;
      if (/^<html\b/.test(tag)) tag = tag.replace(/lang="[^"]*"/, `lang="${language.lang}"`);
      if (/^<meta\b[^>]*property="og:locale"/.test(tag)) return tag.replace(/content="[^"]*"/, `content="${language.locale}"`);
      if (/^<script\b|^<link\b[^>]*rel="(stylesheet|icon|preconnect)"/.test(tag)) return tag.replace('/assets/js/gallery.js', `/assets/js/gallery.${language.lang}.js`);
      tag = tag.replace(/\b(href|action)="([^"]*)"/g, (_, name, value) => `${name}="${value.startsWith('mailto:') ? localizeMail(value, translate) : localizeHref(value, language, pageUrls)}"`);
      if (/^<meta\b[^>]*property="og:url"/.test(tag)) tag = tag.replace(/content="([^"]*)"/, (_, value) => `content="${localizeHref(value, language, pageUrls)}"`);
      for (const name of TEXT_ATTRIBUTES) tag = tag.replace(new RegExp(`(\\s${name})="([^"]*)"`, 'g'), (whole, attribute, value) => hasJapanese(value) ? `${attribute}="${encode(translate(decode(value)))}"` : whole);
      return tag;
    }
    return hasJapanese(token) ? encode(translate(decode(token))) : token;
  }).join('');
  return { html: out.replace(/\/assets\/js\/gallery\.js(\?v=[\w]+)?/g, (_, version = '') => `/assets/js/gallery.${language.lang}.js${version}`), missing };
}

// One block per page: <link rel="alternate"> for crawlers and a visible switcher.
export function alternateLinks(url, languages) {
  const all = [DEFAULT_LANG, ...languages];
  const fallback = languages.find(item => item.lang === 'en') || DEFAULT_LANG;
  return all.map(item => `<link rel="alternate" hreflang="${item.lang}" href="${SITE_ORIGIN}${localUrl(url, item)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${localUrl(url, fallback)}">`;
}
export function languageSwitch(url, current, languages) {
  const all = [DEFAULT_LANG, ...languages];
  return `<div class="lang-switch" role="group" aria-label="Language">${all.map(item => `<a href="${localUrl(url, item)}" lang="${item.lang}" hreflang="${item.lang}"${item.lang === current ? ' aria-current="true"' : ''}>${item.label}</a>`).join('')}</div>`;
}

// The browser script keeps its Japanese messages in string literals; the
// translated copy swaps them and maps messages returned by the server.
export function localizeScript(source, language) {
  let out = source;
  for (const [from, to] of Object.entries(language.script.replace || {}).sort((a, b) => b[0].length - a[0].length)) out = out.split(from).join(to);
  const server = JSON.stringify({ map: language.script.server || {}, fallback: language.script.fallback || '' });
  return `window.JAN_STUDIO_MESSAGES=${server};\n` + out;
}
