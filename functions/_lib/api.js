import { catalog as defaultCatalog } from './catalog.js';
import { PublicError, json, sameOrigin, readJson, readBytes, rateLimit, secureEqual } from './http.js';
import { stripeRequest, sessionParameters, verifyWebhook, StripeError } from './stripe.js';
import { ensureLedger, editionState, reserveEdition, releaseRejected, applySession, reconcileExpired, nowSeconds, verifySession } from './ledger.js';
import { saveViewing } from './viewing.js';
export function deploymentEnv(request,env){
  if(env.STRIPE_MODE!=='test')return env;
  const url=new URL(request.url);
  const preview=env.ENVIRONMENT==='preview'&&url.protocol==='https:'&&url.hostname.endsWith('.janstudio-portfolio.pages.dev');
  const local=env.ENVIRONMENT==='local'&&['localhost','127.0.0.1'].includes(url.hostname);
  return preview||local?env:{...env,CHECKOUT_ENABLED:'false'};
}
export function checkoutReady(env,config=defaultCatalog){
  const mode=env.STRIPE_MODE==='test'?'test':'live';
  return !!(config.enabled&&env.CHECKOUT_ENABLED==='true'&&env.EDITION_DB&&env.RATE_LIMIT_SECRET&&env.STRIPE_WEBHOOK_SECRET&&new RegExp(`^(sk|rk)_${mode}_`).test(env.STRIPE_SECRET_KEY||'')&&(mode!=='test'||['local','preview'].includes(env.ENVIRONMENT))&&Number.isInteger(config.shipping.amount));
}
export const viewingReady=env=>!!(env.VIEWING_ENABLED==='true'&&env.VIEWING_RETENTION_ENABLED==='true'&&env.EDITION_DB&&env.VIEWING_IMAGES&&env.RATE_LIMIT_SECRET&&env.ADMIN_API_TOKEN);
export async function getEdition(env,work,config=defaultCatalog,stripe=path=>stripeRequest(env,path)){
  if(!checkoutReady(env,config)||!work.enabled)return {ready:false,limit:config.edition.limit,artistProofs:config.edition.artistProofs,next:null,amount:config.edition.tiers[0].amount};
  await ensureLedger(env.EDITION_DB,config,work);await reconcileExpired(env.EDITION_DB,work,stripe);
  return editionState(env.EDITION_DB,config,work);
}
async function checkout(request,env,config,stripe){
  sameOrigin(request,config,env);
  if(!checkoutReady(env,config))throw new PublicError(503,'制作・配送条件と決済の準備が整い次第、受付を開始します。');
  const data=await readJson(request),work=config.works.find(w=>w.id===data.work),size=config.sizes.find(s=>s.id===data.size);
  if(!work||!size||data.consent!==true||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(data.requestId||''))throw new PublicError(400,'作品・サイズ・条件の確認欄を確認してください。');
  if(!work.enabled)throw new PublicError(503,'この作品の提供内容を準備中です。');
  await rateLimit(env.EDITION_DB,request,env.RATE_LIMIT_SECRET,'checkout',12);
  await ensureLedger(env.EDITION_DB,config,work);await reconcileExpired(env.EDITION_DB,work,stripe);
  let reservation=await reserveEdition(env.EDITION_DB,config,work,size,data,env.STRIPE_MODE==='test'?'test':'live');
  if(['expired','failed','review','pending','paid'].includes(reservation.status))throw new PublicError(409,'すでに進行中、または確認が必要なお手続きです。Stripeのご案内を確認するか、JAN STUDIOへご連絡ください。');
  if(reservation.checkout_id){
    const session=await stripe('checkout/sessions/'+reservation.checkout_id);
    await applySession(env.EDITION_DB,session,reservation);
    if(session.status==='open'&&session.url&&isCheckoutUrl(session.url))return {url:session.url};
    throw new PublicError(409,'お手続きの状況が変わりました。ページを再読み込みしてご確認ください。');
  }
  try{
    let customer=reservation.customer_id;
    if(!customer){const c=await stripe('customers',{metadata:{janstudio_reservation:reservation.id}},'jan-customer-'+reservation.id);if(!/^cus_[A-Za-z0-9]+$/.test(c.id))throw new StripeError();customer=c.id;await env.EDITION_DB.prepare('UPDATE reservations SET customer_id=? WHERE id=? AND customer_id IS NULL').bind(customer,reservation.id).run();}
    const checkoutConfig=reservation.mode==='test'?{...config,origin:new URL(request.url).origin}:config;
    const session=await stripe('checkout/sessions',sessionParameters(checkoutConfig,work,size,reservation,customer,env),'jan-checkout-'+reservation.id);
    if(!/^cs_[A-Za-z0-9_]+$/.test(session.id||'')||!isCheckoutUrl(session.url))throw new StripeError();
    reservation={...reservation,checkout_id:session.id};
    if(!verifySession(session,reservation))throw new StripeError();
    await env.EDITION_DB.prepare("UPDATE reservations SET checkout_id=?,checkout_url=?,status='open',updated_at=? WHERE id=? AND status='creating'").bind(session.id,session.url,nowSeconds(),reservation.id).run();
    const stored=await env.EDITION_DB.prepare('SELECT checkout_id FROM reservations WHERE id=?').bind(reservation.id).first();
    if(stored.checkout_id!==session.id)throw new StripeError();
    return {url:session.url};
  }catch(e){if(e instanceof StripeError&&e.definitive)await releaseRejected(env.EDITION_DB,reservation);throw e;}
}
function isCheckoutUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='checkout.stripe.com'&&!u.username&&!u.password;}catch{return false;}}
async function webhook(request,env,stripe){
  if(!env.EDITION_DB)throw new PublicError(503,'台帳の接続は準備中です。');
  const event=await verifyWebhook(request,env.STRIPE_WEBHOOK_SECRET,await readBytes(request,1_000_000));
  if(!['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type))return {received:true};
  if(!/^evt_[A-Za-z0-9]+$/.test(event.id||'')||!/^cs_[A-Za-z0-9_]+$/.test(event.data?.object?.id||''))throw new PublicError(400,'Invalid event');
  const session=await stripe('checkout/sessions/'+event.data.object.id);
  let reservation=await env.EDITION_DB.prepare('SELECT * FROM reservations WHERE checkout_id=?').bind(session.id).first();
  if(!reservation){
    // Recover a successful Stripe create whose response was lost before D1 persistence.
    const id=session.metadata?.reservation_id;
    if(!id)throw new PublicError(409,'Unknown reservation');
    reservation=await env.EDITION_DB.prepare('SELECT * FROM reservations WHERE id=?').bind(id).first();
    if(!reservation)throw new PublicError(409,'Unknown reservation');
    const recovered={...reservation,checkout_id:session.id};
    if(reservation.checkout_id||!verifySession(session,recovered))throw new PublicError(409,'Session mismatch');
    await env.EDITION_DB.prepare('UPDATE reservations SET checkout_id=? WHERE id=? AND checkout_id IS NULL').bind(session.id,id).run();reservation=recovered;
  }
  await applySession(env.EDITION_DB,session,reservation,event.id);
  return {received:true};
}
async function collector(request,env,config,stripe){
  const id=new URL(request.url).searchParams.get('session_id');
  if(!env.EDITION_DB||!env.STRIPE_SECRET_KEY)throw new PublicError(503,'お手続きの確認機能を準備中です。');
  if(!/^cs_(?:test_|live_)?[A-Za-z0-9]{10,240}$/.test(id||''))throw new PublicError(400,'お手続き番号を確認できませんでした。');
  const reservation=await env.EDITION_DB.prepare('SELECT * FROM reservations WHERE checkout_id=?').bind(id).first();
  if(!reservation)throw new PublicError(404,'お手続きの記録を確認できませんでした。');
  const session=await stripe('checkout/sessions/'+id);const status=await applySession(env.EDITION_DB,session,reservation);
  const work=config.works.find(w=>w.id===reservation.work_id),size=config.sizes.find(s=>s.id===reservation.size_id);
  return {paid:status==='paid',title:work?.title||reservation.work_id,number:reservation.number,limit:config.edition.limit,size:size?.label||reservation.size_id,amount:reservation.amount};
}
async function admin(request,env,path){
  if(!env.ADMIN_API_TOKEN||!await secureEqual(request.headers.get('Authorization')||'',`Bearer ${env.ADMIN_API_TOKEN}`))throw new PublicError(401,'Authentication required');
  if(!env.EDITION_DB)throw new PublicError(503,'台帳の接続は準備中です。');
  if(path==='/api/admin/viewings'){
    const {results}=await env.EDITION_DB.prepare('SELECT id,name,email,work_id,message,wall_key,created_at,expires_at FROM private_viewings ORDER BY created_at DESC LIMIT 100').all();return json({requests:results.map(({wall_key,...r})=>({...r,hasWall:!!wall_key}))});
  }
  const match=path.match(/^\/api\/admin\/viewings\/([a-f0-9-]{36})\/wall$/);
  if(match){const r=await env.EDITION_DB.prepare('SELECT wall_key FROM private_viewings WHERE id=?').bind(match[1]).first();if(!r?.wall_key||!env.VIEWING_IMAGES)throw new PublicError(404,'Not found');const object=await env.VIEWING_IMAGES.get(r.wall_key);if(!object)throw new PublicError(404,'Not found');return new Response(object.body,{headers:{'Content-Type':'image/webp','Content-Disposition':'attachment; filename="wall-preview.webp"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});}
  throw new PublicError(404,'Not found');
}
export async function handleApi(request,env,config=defaultCatalog,stripe=(path,body,key)=>stripeRequest(env,path,body,key)){
  env=deploymentEnv(request,env);
  const path=new URL(request.url).pathname;
  try{
    if(path.startsWith('/api/admin/')&&request.method==='GET')return await admin(request,env,path);
    if(path==='/api/status'&&request.method==='GET')return json({checkout:checkoutReady(env,config),viewing:viewingReady(env)});
    if(path.startsWith('/api/editions/')&&request.method==='GET'){const work=config.works.find(w=>path==='/api/editions/'+w.id);if(!work)throw new PublicError(404,'作品が見つかりません。');return json(await getEdition(env,work,config,stripe));}
    if(path==='/api/checkout'&&request.method==='POST')return json(await checkout(request,env,config,stripe));
    if(path==='/api/stripe-webhook'&&request.method==='POST')return json(await webhook(request,env,stripe));
    if(path==='/api/collector'&&request.method==='GET')return json(await collector(request,env,config,stripe));
    if(path==='/api/private-viewing'&&request.method==='POST'){sameOrigin(request,config,env);if(!viewingReady(env))throw new PublicError(503,'Wall Previewの受付を準備中です。');await rateLimit(env.EDITION_DB,request,env.RATE_LIMIT_SECRET,'viewing',5);return json(await saveViewing(request,env,config),201);}
    throw new PublicError(404,'ページが見つかりません。');
  }catch(e){if(e instanceof PublicError)return json({message:e.message},e.status);return json({message:'受付の接続を確認中です。しばらくお待ちください。'},503);}
}
