import fs from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { ROOT, readCatalog, orderedPhotos, validatePreviewFiles } from './catalog.mjs';
import { readShop, saleFingerprint, printOffers } from './commerce.mjs';
import { homePage, editionsPage, artworkPage, seriesPage, aboutPage, photographsPage, auxiliaryPages } from './render-gallery.mjs';
import { updatePageMetadata, sitemapXml, artworkStructuredData } from './seo.mjs';
import { variantUrls } from './responsive-images.mjs';
import { readLanguages, localizePage, localizeScript, alternateLinks, languageSwitch, localUrl, DEFAULT_LANG } from './i18n.mjs';

export async function buildSite() {
  const {gallery,collection}=await readCatalog(), shop=await readShop();
  await validatePreviewFiles(gallery,collection);
  const works=collection.works.filter(w=>w.published), photos=orderedPhotos(gallery.photos,false);
  for(const w of works) printOffers(shop,w);
  const pages={
    '/':homePage(works,shop), '/works':editionsPage(works,shop),
    ...Object.fromEntries(works.map(w=>[`/works/${w.id}`,artworkPage(w,works,shop)])),
    '/works/after-the-rite':seriesPage(collection.series,works,shop),
    '/about':aboutPage(collection.works),
    ...auxiliaryPages(works,shop)
  };
  for(const asset of ['css/gallery.css','js/gallery.js']){
    const hash=createHash('sha256').update(await fs.readFile(path.join(ROOT,'assets',asset))).digest('hex').slice(0,12);
    for(const url of Object.keys(pages))pages[url]=pages[url].replaceAll(`/assets/${asset}?v=1`,`/assets/${asset}?v=${hash}`);
  }
  // Translated copies live under /<lang>/; the Japanese pages stay the source.
  const languages=await readLanguages(ROOT), privateUrls=['/404','/welcome-collector'];
  const sourceUrls=Object.keys(pages).filter(url=>!privateUrls.includes(url)), pageUrls=new Set(sourceUrls), missing={}, alternates={};
  const decorate=(html,url,lang)=>html.replace(/(<link rel="canonical" href="[^"]*">)/,(_,tag)=>tag+alternateLinks(url,languages)).replace(/(<meta property="og:locale" content="[^"]*">)/,(_,tag)=>tag+[DEFAULT_LANG,...languages].filter(item=>item.lang!==lang).map(item=>`<meta property="og:locale:alternate" content="${item.locale}">`).join('')).replace('</nav></header>',languageSwitch(url,lang,languages)+'</nav></header>');
  for(const language of languages){
    for(const url of sourceUrls){
      const result=localizePage(pages[url],language,pageUrls);
      for(const text of result.missing)(missing[language.lang]??=new Set()).add(text);
      pages[localUrl(url,language)]=decorate(result.html,url,language.lang);
    }
  }
  for(const url of sourceUrls){
    pages[url]=decorate(pages[url],url,DEFAULT_LANG.lang);
    for(const item of [DEFAULT_LANG,...languages])alternates[localUrl(url,item)]=[DEFAULT_LANG,...languages].map(other=>({lang:other.lang,url:localUrl(url,other)}));
  }
  for(const url of privateUrls)if(pages[url])pages[url]=pages[url].replace('</nav></header>',languageSwitch('/',DEFAULT_LANG.lang,languages)+'</nav></header>');
  for(const [lang,texts] of Object.entries(missing))console.warn(`翻訳が未登録の文言（${lang}）: ${texts.size}件。content/i18n/${lang}.json に追加してください。`);
  if(process.env.I18N_MISSING_DIR)for(const [lang,texts] of Object.entries(missing))await fs.writeFile(path.join(process.env.I18N_MISSING_DIR,`missing-${lang}.json`),JSON.stringify([...texts],null,1));
  const fileOf=url=>url==='/'?'index.html':url.endsWith('/')?url.slice(1)+'index.html':url.slice(1)+'.html';
  for(const [url,html] of Object.entries(pages)) {
    const file=path.join(ROOT,fileOf(url));
    await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,html);
  }
  const indexable=Object.entries(pages).filter(([url])=>!['/404','/welcome-collector'].includes(url)).map(([url,html])=>({url,html}));
  const previous=JSON.parse(await fs.readFile(path.join(ROOT,'content/page-updates.json'),'utf8').catch(()=> '{}'));
  const updates=updatePageMetadata(indexable,previous);
  await fs.writeFile(path.join(ROOT,'content/page-updates.json'),JSON.stringify(updates,null,2)+'\n');
  const publishedImages=new Set([...photos.map(p=>p.image.url),...works.flatMap(w=>w.images.map(image=>image.url))]);
  const sitemapPages=indexable.map(({url,html})=>({url,alternates:alternates[url]||[],...(updates[url].lastmod?{lastmod:updates[url].lastmod}:{}),images:[...new Set([...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match=>match[1]).filter(image=>publishedImages.has(image)))]}));
  const sitemapDocument=sitemapXml(sitemapPages);
  await fs.writeFile(path.join(ROOT,'sitemap.xml'),sitemapDocument);
  await fs.writeFile(path.join(ROOT,'functions/_lib/sitemap-pages.js'),`// Generated; only public canonical pages and published previews.\nexport const sitemapPages = ${JSON.stringify(sitemapPages)};\nexport const sitemapDocument = ${JSON.stringify(sitemapDocument)};\n`);
  const runtime={origin:'https://janstudio.app',enabled:shop.status==='live',edition:shop.edition,sizes:shop.variants,shipping:shop.shipping,specification:shop.specification,works:works.map(w=>({id:w.id,title:w.title,enabled:shop.status==='live'&&!!w.sale.signed&&!!w.sale.certificate,description:w.description,images:w.images,sale:w.sale,fingerprint:saleFingerprint(shop,w),schema:artworkStructuredData(w,shop)}))};
  await fs.writeFile(path.join(ROOT,'functions/_lib/catalog.js'),`// Generated server manifest. No credentials.\nexport const catalog = ${JSON.stringify(runtime)};\n`);
  await fs.writeFile(path.join(ROOT,'functions/_lib/collection.js'),`export const artworkPaths = ${JSON.stringify(works.map(w=>'/works/'+w.id))};\n`);
  const dist=path.join(ROOT,'dist');await fs.rm(dist,{recursive:true,force:true});await fs.mkdir(dist);
  for(const url of Object.keys(pages)) {
    const name=fileOf(url);await fs.mkdir(path.dirname(path.join(dist,name)),{recursive:true});await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  }
  for(const name of ['_headers','_redirects','_routes.json','robots.txt','llms.txt','sitemap.xml']) await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  // Only reviewed presentation assets are deployable; keep capture notes and source files private.
  for(const name of ['assets/css/gallery.css','assets/js/gallery.js','assets/img/favicon.svg','assets/img/profile.webp','assets/img/private-viewing-room.webp']) {
    await fs.mkdir(path.dirname(path.join(dist,name)),{recursive:true});await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  }
  const script=await fs.readFile(path.join(ROOT,'assets/js/gallery.js'),'utf8');
  for(const language of languages)await fs.writeFile(path.join(dist,`assets/js/gallery.${language.lang}.js`),localizeScript(script,language));
  // The Photographs page was removed; only award-work previews are published.
  const urls=new Set(works.flatMap(w=>w.images.flatMap(i=>[i.url,...Object.values(variantUrls(i)).filter(url=>existsSync(path.join(ROOT,url.slice(1))))])));
  for(const url of urls){await fs.mkdir(path.dirname(path.join(dist,url.slice(1))),{recursive:true});await fs.copyFile(path.join(ROOT,url.slice(1)),path.join(dist,url.slice(1)));}
  return {photos:photos.length,works:works.length,output:dist};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) buildSite().then(r=>console.log(`公開用サイト: ${r.photos}枚 / ${r.works}作品 → ${r.output}`)).catch(e=>{console.error(e.message);process.exitCode=1;});
