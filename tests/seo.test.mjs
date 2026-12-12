import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readCatalog,validateCatalog } from '../scripts/catalog.mjs';
import { readShop } from '../scripts/commerce.mjs';
import { artworkSeo,artworkStructuredData,siteStructuredData,ARTIST_ID,ORGANIZATION_ID,WEBSITE_ID,updatePageMetadata,sitemapXml } from '../scripts/seo.mjs';
import { onRequestGet } from '../functions/sitemap.xml.js';

test('更新日は変わった本文だけ進み、再ビルドと所有権タグだけの変更では変わらない',()=>{
 const before=[{url:'/',html:'<head></head><body>Gallery</body>'},{url:'/works/conjure',html:'old'}],baseline=updatePageMetadata(before,{},'2026-10-22T10:00:00Z');
 const after=[{url:'/',html:'<head><meta name="google-site-verification" content="example"></head><body>Gallery</body>'},{url:'/works/conjure',html:'new'}],updated=updatePageMetadata(after,baseline,'2026-10-25T20:00:00Z');assert.equal(updated['/'].lastmod,undefined);assert.equal(updated['/works/conjure'].lastmod,'2026-10-25T20:00:00.000Z');assert.deepEqual(updatePageMetadata(after,updated),updated);assert.ok(!sitemapXml([{url:'/'}]).includes('conjure'));
});
test('サイトの識別子を統一し、既存のプロフィール・作品・コレクション情報を失わず統合する',()=>{
 const original={'@context':'https://schema.org','@type':'ProfilePage',name:'Artist profile',url:'https://janstudio.app/about',mainEntity:{'@type':'Person','@id':ARTIST_ID,name:'糴川 樹',alternateName:'Itsuki Serikawa',award:['Verified award'],sameAs:['https://example.com/verified-profile']}};
 const before=structuredClone(original),data=siteStructuredData({title:'Itsuki Serikawa',description:'写真作家',url:'/about',structured:original}),nodes=data['@graph'];
 assert.deepEqual(original,before);assert.equal(nodes.filter(n=>n['@id']===ARTIST_ID).length,1);assert.equal(nodes.filter(n=>n['@id']===ORGANIZATION_ID).length,1);assert.equal(nodes.filter(n=>n['@id']===WEBSITE_ID).length,1);
 const profile=nodes.find(n=>n['@type']==='ProfilePage'),person=nodes.find(n=>n['@id']===ARTIST_ID);assert.deepEqual(profile.mainEntity,{'@id':ARTIST_ID});assert.deepEqual(person.award,['Verified award']);assert.deepEqual(person.sameAs,['https://example.com/verified-profile']);assert.ok(person.alternateName.includes('糴川 樹'));assert.equal(person.name,'Itsuki Serikawa');assert.deepEqual(profile.isPartOf,{'@id':WEBSITE_ID});
 const collection={'@context':'https://schema.org','@type':'CollectionPage',name:'Editions',url:'https://janstudio.app/works',mainEntity:{'@type':'ItemList',itemListElement:[{'@type':'ListItem',position:1,url:'https://janstudio.app/works/conjure'}]}};
 const merged=siteStructuredData({title:'Editions',description:'Selected works',url:'/works',structured:collection});assert.deepEqual(merged['@graph'].find(n=>n['@type']==='CollectionPage').mainEntity,collection.mainEntity);
 const again=siteStructuredData({title:'Editions',description:'Selected works',url:'/works',structured:merged});assert.equal(again['@graph'].length,merged['@graph'].length);assert.equal(new Set(again['@graph'].map(n=>n['@id'])).size,again['@graph'].length);
 assert.deepEqual(siteStructuredData({title:'Collector',url:'/welcome-collector',privatePage:true,structured:{'@type':'Person',email:'private@example.com',name:'Private customer'}}),{});
});
test('作品の画像と作者を共通IDで結び、組写真の各画像を示し、存在しないライセンスを出さない',async()=>{
 const {collection}=await readCatalog(),shop=await readShop();
 for(const work of collection.works.filter(w=>w.published)){
  const schema=artworkStructuredData(work,shop),art=schema['@graph'].find(n=>n['@type']==='VisualArtwork');assert.deepEqual(art.creator,{'@id':ARTIST_ID});assert.equal(art.image.length,work.images.length);
  for(const [index,image] of art.image.entries()){assert.equal(image.contentUrl,'https://janstudio.app'+work.images[index].url);assert.equal(image.url,image.contentUrl);assert.equal(image.creator['@id'],ARTIST_ID);assert.equal(image.creditText,'Itsuki Serikawa / JAN STUDIO');assert.equal(image.copyrightNotice,'© Itsuki Serikawa');assert.ok(image.caption.includes(work.story?.imageAlt||work.description));if(work.images.length>1)assert.ok(image.caption.includes(`（${index+1}/${work.images.length}）`));assert.equal(image.license,undefined);assert.equal(image.acquireLicensePage,undefined);}
  const merged=siteStructuredData({title:work.title,description:work.description,url:'/works/'+work.id,image:work.images[0],structured:schema});assert.equal(merged['@graph'].filter(n=>n['@type']==='VisualArtwork').length,1);assert.equal(merged['@graph'].filter(n=>n['@id']===ARTIST_ID).length,1);assert.equal(new Set(merged['@graph'].map(n=>n['@id'])).size,merged['@graph'].length);
 }
});
test('画像サイトマップは公開プレビューのみを重複なく含み、廃止タグと非公開画像を出さない',()=>{
 const xml=sitemapXml([{url:'/works/conjure',lastmod:'invalid',images:['/assets/previews/conjure.jpg','/assets/previews/conjure.jpg','/assets/originals/master.tiff','https://external.example/private.jpg','/content/private.jpg']},{url:'/collecting',lastmod:'2026-10-26T00:00:00Z'}]);
 assert.match(xml,/xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);assert.equal((xml.match(/<image:image>/g)||[]).length,1);assert.match(xml,/<image:loc>https:\/\/janstudio.app\/assets\/previews\/conjure.jpg<\/image:loc>/);assert.ok(!/originals|external.example|content\/private|image:caption|image:title|image:license|invalid/.test(xml));assert.match(xml,/<lastmod>2026-10-26T00:00:00Z<\/lastmod>/);
});
test('旧CMSへ通信せず、正規URLだけのサイトマップを返す。受取ページ・非公開画像・管理画面は含めない',async t=>{
 t.mock.method(globalThis,'fetch',()=>{throw new Error('Legacy CMS must not be contacted');});const response=await onRequestGet(),xml=await response.text();assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'application/xml; charset=UTF-8');const {collection,gallery}=await readCatalog();for(const w of collection.works.filter(w=>w.published)){assert.ok(xml.includes('https://janstudio.app/works/'+w.id+'</loc>'));for(const image of w.images)assert.ok(xml.includes('<image:loc>https://janstudio.app'+image.url+'</image:loc>'));}assert.equal(xml,await fs.readFile(new URL('../dist/sitemap.xml',import.meta.url),'utf8'));assert.equal((xml.match(/<url>/g)||[]).length,24);assert.ok(!/\/awards|welcome-collector|\/api|\/content|\/tools|\/project|\/journal/.test(xml));assert.match(xml,/\/works\/after-the-rite/);assert.match(xml,/\/collecting/);assert.doesNotMatch(xml,/\/apps/);for(const photo of gallery.photos.filter(p=>!p.published))assert.ok(!xml.includes(photo.image.url));
});
test('写真以外のアプリ紹介ページを配信せず、旧URLはホームへ転送する',async()=>{
 const files=await fs.readdir(new URL('../dist/',import.meta.url),{recursive:true});assert.ok(!files.some(name=>/(?:^|\/)apps(?:\/|\.html$)|pulsedeck|jan-monitor/.test(name)));
 const home=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');assert.doesNotMatch(home,/href="\/apps/);
 const redirects=await fs.readFile(new URL('../dist/_redirects',import.meta.url),'utf8');assert.match(redirects,/^\/apps \/ 301$/m);assert.match(redirects,/^\/apps\/\* \/ 301$/m);
});
test('各作品は固有URL・正確な受賞区分を持ち、準備中の仕様・価格をOfferやInStockとして偽らない',async()=>{
 const {collection}=await readCatalog(),shop=await readShop();
 for(const w of collection.works.filter(w=>w.published)){const seo=artworkSeo(w,shop),data=artworkStructuredData(w,shop),art=data['@graph'].find(v=>v['@type']==='VisualArtwork');assert.ok(seo.title.startsWith(w.title));assert.equal(art.url,'https://janstudio.app/works/'+w.id);assert.equal(art.award.length,w.awards.length);assert.ok(!JSON.stringify(data).includes('"Offer"'));assert.ok(!JSON.stringify(data).includes('InStock'));for(const award of w.awards.filter(a=>a.sourceType==='site'||a.sourceType==='gallery'))assert.ok(!art.sameAs.includes(award.sourceUrl));}
 assert.doesNotMatch(artworkSeo(collection.works[0],shop).description,/[0-9]円/);assert.doesNotMatch(artworkSeo(collection.works[0],shop).description,/[0-9]部/);
 const edit=structuredClone(shop);edit.edition.limit=6;assert.doesNotMatch(artworkSeo(collection.works[0],edit).description,/[0-9]部/);
});
test('静的HTMLに7セクション・日英本文を出し、価格を表示せず、SNS・未確定の品質保証を表示しない',async()=>{
 const html=await fs.readFile(new URL('../dist/works/conjure.html',import.meta.url),'utf8');assert.match(html,/canonical" href="https:\/\/janstudio.app\/works\/conjure/);assert.match(html,/robots" content="index,follow/);assert.doesNotMatch(html,/¥|[0-9]円|98,000|135,000|180,000/);assert.match(html,/個別にご相談/);assert.match(html,/作家サイン・作品証明書（COA）付き/);assert.match(html,/作品の背景/);assert.match(html,/lang="en"/);assert.equal((html.match(/<section class="gallery-section/g)||[]).length,6);assert.match(html,/<section class="artwork-hero"/);assert.ok(!/Hahnem|100年以上|ミュージアムアクリル|2〜3週間|100%無償|Instagram|twitter:|SNS/.test(html));assert.doesNotMatch(html,/data-acquire[ >=]|data-acquisition=/);assert.match(html,/fieldset disabled/);
 const receipt=await fs.readFile(new URL('../dist/welcome-collector.html',import.meta.url),'utf8');assert.match(receipt,/noindex,nofollow/);
});
test('公開写真17枚を保持し、元画像・台帳・非公開写真をdistへ混入させない',async()=>{
 const {gallery}=await readCatalog();assert.equal(gallery.photos.filter(p=>p.published).length,17);assert.equal(createHash('sha256').update(await fs.readFile(new URL('../content/gallery.json',import.meta.url))).digest('hex'),'f9e5dd21f859564543919f31db6bc5cefd87a994400fdc6ddc912bbe044b113a');
 for(const p of gallery.photos.filter(p=>!p.published))await assert.rejects(fs.access(new URL('../dist'+p.image.url,import.meta.url)));
 for(const p of ['content','tools','.env','migrations','.dev.vars','.studio-connection.env'])await assert.rejects(fs.access(new URL('../dist/'+p,import.meta.url)));
});
test('管理画面へ入る制作情報とシリーズの形を検証する',async()=>{
 const {gallery,collection}=await readCatalog();for(const change of [c=>c.works[0].story.statementJa='a'.repeat(5001),c=>c.works[0].story.sourceUrl='javascript:alert(1)',c=>c.works[0].sale.certificate='yes',c=>c.series.chapters=['incomplete']]){const c=structuredClone(collection);change(c);assert.throws(()=>validateCatalog(gallery,c));}
});

test('単独受賞の作品にも公式掲載ページを必ず表示し、すべての掲載先を保つ',async()=>{
 const {collection}=await readCatalog();for(const work of collection.works.filter(w=>w.published)){const html=await fs.readFile(new URL('../dist/works/'+work.id+'.html',import.meta.url),'utf8');for(const award of work.awards.filter(a=>a.sourceUrl))assert.ok(html.includes(award.sourceUrl.replaceAll('&','&amp;')),work.id+' / '+award.sourceUrl);}
});
