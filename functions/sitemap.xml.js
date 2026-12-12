import { sitemapDocument } from './_lib/sitemap-pages.js';
export async function onRequestGet(){
 return new Response(sitemapDocument,{headers:{'Content-Type':'application/xml; charset=UTF-8','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
}
