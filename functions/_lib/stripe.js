import { PublicError, secureEqual } from './http.js';
export const STRIPE_VERSION='2026-09-30.endive';
function flatten(value,prefix='',out=new URLSearchParams()){
  for(const [key,v] of Object.entries(value)){
    if(v===undefined||v===null)continue;
    const name=prefix?`${prefix}[${key}]`:key;
    if(typeof v==='object')flatten(v,name,out);else out.append(name,String(v));
  }
  return out;
}
export class StripeError extends PublicError {
  constructor(definitive=false){super(503,'決済サービスとの接続を確認できません。再度お試しください。同じお手続き番号で確認します。');this.definitive=definitive;}
}
export async function stripeRequest(env,path,body,key,fetcher=fetch){
  const headers={Authorization:`Bearer ${env.STRIPE_SECRET_KEY}`,'Stripe-Version':STRIPE_VERSION};
  if(body){headers['Content-Type']='application/x-www-form-urlencoded';headers['Idempotency-Key']=key;}
  let response;try{response=await fetcher('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers,body:body?flatten(body):undefined,signal:AbortSignal.timeout(20000)});}catch{throw new StripeError();}
  if(!response.ok)throw new StripeError(!!body&&response.status>=400&&response.status<500&&![409,429].includes(response.status));
  try{return await response.json();}catch{throw new StripeError();}
}
export function sessionParameters(config,work,size,reservation,customer,env){
  const bank=env.BANK_TRANSFER_ENABLED==='true';
  const metadata={reservation_id:reservation.id,work_id:work.id,edition:String(reservation.number),size:size.id,fingerprint:reservation.fingerprint};
  return {
    mode:'payment',ui_mode:'hosted_page',customer,
    allowed_payment_method_types:bank?['card','customer_balance']:['card'],
    ...(bank?{payment_method_options:{customer_balance:{funding_type:'bank_transfer',bank_transfer:{type:'jp_bank_transfer'}}}}:{}),
    billing_address_collection:'required',shipping_address_collection:{allowed_countries:['JP']},
    customer_update:{address:'auto',shipping:'auto'},
    name_collection:{individual:{enabled:true,optional:false}},
    custom_fields:[{key:'company',label:{type:'custom',custom:'法人名（任意）'},type:'text',optional:true,text:{maximum_length:140}}],
    line_items:[{price_data:{currency:'jpy',unit_amount:reservation.amount,tax_behavior:'inclusive',product_data:{name:`${work.title} — Edition #${reservation.number}/${config.edition.limit}`,description:`${size.label} / ${size.paperWidthMm} × ${size.paperHeightMm} mm（用紙） / 全サイズ共有限定版`}},quantity:1}],
    shipping_options:[{shipping_rate_data:{type:'fixed_amount',display_name:'国内配送',fixed_amount:{amount:reservation.shipping_amount,currency:'jpy'},tax_behavior:'inclusive'}}],
    consent_collection:{terms_of_service:'required'},
    custom_text:{terms_of_service_acceptance:{message:`[制作・配送・返品・支払条件](${config.origin}/legal)を確認しました。`},submit:{message:`発送目安：${config.specification.dispatch}。返品・交換等は上記の取引条件をご確認ください。`}},
    client_reference_id:reservation.id,metadata,payment_intent_data:{metadata},
    expires_at:reservation.expires_at,
    success_url:`${config.origin}/welcome-collector?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:`${config.origin}/works/${work.id}#acquisition`
  };
}
export async function verifyWebhook(request,secret,raw,now=Math.floor(Date.now()/1000)){
  if(!secret)throw new PublicError(503,'Webhookの接続は準備中です。');
  const header=request.headers.get('Stripe-Signature')||'',pieces=header.split(',').map(v=>v.split('='));
  const t=pieces.find(([k])=>k==='t')?.[1],signatures=pieces.filter(([k])=>k==='v1').map(([,v])=>v);
  if(!/^\d{10}$/.test(t||'')||Math.abs(now-Number(t))>300||!signatures.length)throw new PublicError(400,'Invalid signature');
  const message=new TextEncoder().encode(t+'.'+new TextDecoder().decode(raw));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,message));
  const hex=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('');
  let valid=false;for(const s of signatures)if(/^[a-f0-9]{64}$/.test(s)&&await secureEqual(hex,s))valid=true;
  if(!valid)throw new PublicError(400,'Invalid signature');
  try{return JSON.parse(new TextDecoder().decode(raw));}catch{throw new PublicError(400,'Invalid event');}
}
