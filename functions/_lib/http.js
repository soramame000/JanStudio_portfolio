export class PublicError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
export const responseHeaders={
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
};
export const json=(data,status=200)=>Response.json(data,{status,headers:responseHeaders});
export function sameOrigin(request,config,env){
  const url=new URL(request.url), origin=request.headers.get('Origin');
  const allowed=url.origin===config.origin || (env.ENVIRONMENT==='preview'&&url.protocol==='https:'&&url.hostname.endsWith('.janstudio-portfolio.pages.dev')) || (env.ENVIRONMENT==='local'&&['localhost','127.0.0.1'].includes(url.hostname));
  if(!allowed||origin!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')throw new PublicError(403,'このサイトのフォームからお手続きください。');
}
export async function readBytes(request,max){
  if(Number(request.headers.get('Content-Length'))>max)throw new PublicError(413,'送信内容が大きすぎます。');
  const reader=request.body?.getReader();if(!reader)return new Uint8Array();
  const parts=[];let length=0;
  while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw new PublicError(413,'送信内容が大きすぎます。');}parts.push(value);}
  const bytes=new Uint8Array(length);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length;}return bytes;
}
export async function readJson(request,max=6000){
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw new PublicError(415,'送信形式を確認してください。');
  try{return JSON.parse(new TextDecoder().decode(await readBytes(request,max)));}catch(e){if(e instanceof PublicError)throw e;throw new PublicError(400,'入力内容を確認してください。');}
}
export async function secureEqual(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  const digest=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
  const [x,y]=await Promise.all([digest(a),digest(b)]);let difference=0;for(let i=0;i<x.length;i++)difference|=x[i]^y[i];return difference===0;
}
export async function rateLimit(db,request,secret,kind,limit,now=Math.floor(Date.now()/1000)){
  if(!secret)throw new PublicError(503,'受付を準備中です。');
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  const period=Math.floor(now/3600),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${kind}:${period}:${ip}`)));
  const hash=Array.from(signature,b=>b.toString(16).padStart(2,'0')).join('');
  const row=await db.prepare('INSERT INTO request_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(hash,now+7200).first();
  await db.prepare('DELETE FROM request_limits WHERE expires_at < ?').bind(now).run();
  if(row.count>limit)throw new PublicError(429,'短時間に多くのお手続きがありました。しばらくお待ちください。');
}
