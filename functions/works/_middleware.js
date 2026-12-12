import { catalog } from '../_lib/catalog.js';
import { checkoutReady, getEdition, deploymentEnv } from '../_lib/api.js';
const safe=value=>JSON.stringify(value).replace(/</g,'\\u003c');
export async function onRequest(context){
  const response=await context.next(),work=catalog.works.find(w=>new URL(context.request.url).pathname.replace(/\/$/,'')==='/works/'+w.id);
  const env=deploymentEnv(context.request,context.env);
  if(!work?.enabled||response.status!==200||!response.headers.get('Content-Type')?.includes('text/html')||!checkoutReady(env,catalog))return response;
  try{
    const state=await getEdition(env,work);
    const schema=structuredClone(work.schema),art=schema['@graph'].find(item=>item['@type']==='VisualArtwork');
    if(state.next){art['@type']=['VisualArtwork','Product'];art.brand={'@type':'Brand',name:'JAN STUDIO'};art.offers={'@type':'Offer',url:catalog.origin+'/works/'+work.id,priceCurrency:'JPY',price:String(state.amount),itemCondition:'https://schema.org/NewCondition',availability:'https://schema.org/InStock',seller:{'@type':'Organization',name:'JAN STUDIO'}};}
    else if(state.collected===state.limit){art['@type']=['VisualArtwork','Product'];art.offers={'@type':'Offer',url:catalog.origin+'/works/'+work.id,priceCurrency:'JPY',price:String(catalog.edition.tiers.at(-1).amount),availability:'https://schema.org/SoldOut'};}
    let html=await response.text();html=html.replace(/(<script id="artwork-schema" type="application\/ld\+json">)[\s\S]*?(<\/script>)/,(_,a,b)=>a+safe(schema)+b);
    if(state.next)html=html.replace(/(<p class="acquisition-price" data-current-price>)[^<]*/,(_,a)=>a+'¥'+state.amount.toLocaleString('ja-JP')).replace('Preparing for acquisition',`Edition of ${state.limit} — #${state.next}/${state.limit} Available`);
    const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.delete('ETag');return new Response(html,{status:200,headers});
  }catch{return new Response(await response.text(),{status:200,headers:{...Object.fromEntries(response.headers),'Cache-Control':'no-store'}});}
}
