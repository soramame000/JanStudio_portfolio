import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { ROOT, readCatalog, orderedPhotos, validatePreviewFiles } from './catalog.mjs';
import { readShop, saleFingerprint, printOffers } from './commerce.mjs';
import { homePage, editionsPage, artworkPage, seriesPage, aboutPage, photographsPage, auxiliaryPages } from './render-gallery.mjs';
import { updatePageMetadata, sitemapXml, artworkStructuredData } from './seo.mjs';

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
  for(const [url,html] of Object.entries(pages)) {
    const file=path.join(ROOT,url==='/'?'index.html':url.slice(1)+'.html');
    await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,html);
  }
  const indexable=Object.entries(pages).filter(([url])=>!['/404','/welcome-collector'].includes(url)).map(([url,html])=>({url,html}));
  const previous=JSON.parse(await fs.readFile(path.join(ROOT,'content/page-updates.json'),'utf8').catch(()=> '{}'));
  const updates=updatePageMetadata(indexable,previous);
  await fs.writeFile(path.join(ROOT,'content/page-updates.json'),JSON.stringify(updates,null,2)+'\n');
  const publishedImages=new Set([...photos.map(p=>p.image.url),...works.flatMap(w=>w.images.map(image=>image.url))]);
  const sitemapPages=indexable.map(({url,html})=>({url,...(updates[url].lastmod?{lastmod:updates[url].lastmod}:{}),images:[...new Set([...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match=>match[1]).filter(image=>publishedImages.has(image)))]}));
  const sitemapDocument=sitemapXml(sitemapPages);
  await fs.writeFile(path.join(ROOT,'sitemap.xml'),sitemapDocument);
  await fs.writeFile(path.join(ROOT,'functions/_lib/sitemap-pages.js'),`// Generated; only public canonical pages and published previews.\nexport const sitemapPages = ${JSON.stringify(sitemapPages)};\nexport const sitemapDocument = ${JSON.stringify(sitemapDocument)};\n`);
  const runtime={origin:'https://janstudio.app',enabled:shop.status==='live',edition:shop.edition,sizes:shop.variants,shipping:shop.shipping,specification:shop.specification,works:works.map(w=>({id:w.id,title:w.title,enabled:shop.status==='live'&&!!w.sale.signed&&!!w.sale.certificate,description:w.description,images:w.images,sale:w.sale,fingerprint:saleFingerprint(shop,w),schema:artworkStructuredData(w,shop)}))};
  await fs.writeFile(path.join(ROOT,'functions/_lib/catalog.js'),`// Generated server manifest. No credentials.\nexport const catalog = ${JSON.stringify(runtime)};\n`);
  await fs.writeFile(path.join(ROOT,'functions/_lib/collection.js'),`export const artworkPaths = ${JSON.stringify(works.map(w=>'/works/'+w.id))};\n`);
  const dist=path.join(ROOT,'dist');await fs.rm(dist,{recursive:true,force:true});await fs.mkdir(dist);
  for(const url of Object.keys(pages)) {
    const name=url==='/'?'index.html':url.slice(1)+'.html';await fs.mkdir(path.dirname(path.join(dist,name)),{recursive:true});await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  }
  for(const name of ['_headers','_redirects','_routes.json','robots.txt','llms.txt','sitemap.xml']) await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  // Only reviewed presentation assets are deployable; keep capture notes and source files private.
  for(const name of ['assets/css/gallery.css','assets/js/gallery.js','assets/img/favicon.svg','assets/img/profile.webp','assets/img/private-viewing-room.webp']) {
    await fs.mkdir(path.dirname(path.join(dist,name)),{recursive:true});await fs.copyFile(path.join(ROOT,name),path.join(dist,name));
  }
  // The Photographs page was removed; only award-work previews are published.
  const urls=new Set(works.flatMap(w=>w.images.map(i=>i.url)));
  for(const url of urls){await fs.mkdir(path.dirname(path.join(dist,url.slice(1))),{recursive:true});await fs.copyFile(path.join(ROOT,url.slice(1)),path.join(dist,url.slice(1)));}
  return {photos:photos.length,works:works.length,output:dist};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) buildSite().then(r=>console.log(`公開用サイト: ${r.photos}枚 / ${r.works}作品 → ${r.output}`)).catch(e=>{console.error(e.message);process.exitCode=1;});
