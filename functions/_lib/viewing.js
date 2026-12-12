import { PublicError, readBytes } from './http.js';
export function webpDimensions(bytes){
  const ascii=(at,n)=>String.fromCharCode(...bytes.subarray(at,at+n)),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<30||ascii(0,4)!=='RIFF'||ascii(8,4)!=='WEBP'||v.getUint32(4,true)+8!==bytes.length)throw new PublicError(400,'写真を変換し直してください。');
  let dimensions;
  for(let at=12;at+8<=bytes.length;){const type=ascii(at,4),length=v.getUint32(at+4,true),p=at+8;if(p+length>bytes.length||!['VP8 ','VP8L','VP8X','ALPH','ICCP'].includes(type))throw new PublicError(400,'位置情報や追加情報を含まない写真を送信してください。');
    if(type==='VP8X'&&length>=10){if(bytes[p]&2)throw new PublicError(400,'静止画を選んでください。');dimensions={width:1+bytes[p+4]+(bytes[p+5]<<8)+(bytes[p+6]<<16),height:1+bytes[p+7]+(bytes[p+8]<<8)+(bytes[p+9]<<16)};}
    if(type==='VP8 '&&length>=10&&ascii(p+3,3)==='\x9d\x01\x2a')dimensions={width:v.getUint16(p+6,true)&16383,height:v.getUint16(p+8,true)&16383};
    if(type==='VP8L'&&length>=5&&bytes[p]===47){const bits=v.getUint32(p+1,true);dimensions={width:(bits&16383)+1,height:((bits>>>14)&16383)+1};}
    at=p+length+(length&1);if(at>bytes.length)throw new PublicError(400,'写真形式を確認してください。');
  }
  if(!dimensions||dimensions.width<1||dimensions.height<1||Math.max(dimensions.width,dimensions.height)>1600)throw new PublicError(400,'壁面写真は長辺1600px以下に変換してください。');
  return dimensions;
}
export async function saveViewing(request,env,config,now=Math.floor(Date.now()/1000)){
  if(!request.headers.get('Content-Type')?.startsWith('multipart/form-data;'))throw new PublicError(415,'フォームから送信してください。');
  const bytes=await readBytes(request,2_200_000);
  const data=await new Request('https://local.invalid',{method:'POST',headers:{'Content-Type':request.headers.get('Content-Type')},body:bytes}).formData();
  const field=(key,max)=>{const v=data.get(key);if(typeof v!=='string'||v.length>max)throw new PublicError(400,'入力内容を確認してください。');return v.trim();};
  const name=field('name',100),email=field('email',254),work=field('work',80),message=field('message',3000);
  const choice=(key,options,fallback)=>{const value=data.has(key)?field(key,80):fallback;if(!Object.hasOwn(options,value))throw new PublicError(400,'サイズ・用途・ご希望を選び直してください。');return options[value];};
  const size=choice('size',Object.fromEntries([['undecided','未定・相談したい'],...config.sizes.map(s=>[s.id,s.label])]),'undecided');
  const usage=choice('usage',{undecided:'未定',personal:'個人のコレクション・ご自宅',business:'法人・事業用の空間'},'undecided');
  const purpose=choice('purpose',{question:'作品・仕様について相談したい',launch:'販売開始の案内を希望','wall-preview':'飾ったイメージを見たい'},'question');
  const inquiry=`【ご検討サイズ】${size}\n【用途】${usage}\n【ご希望】${purpose}\n\n${message}`;
  if(data.get('website'))throw new PublicError(400,'送信内容を確認してください。');
  if(!name||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||data.get('consent')!=='on'||!['undecided','after-the-rite',...config.works.map(w=>w.id)].includes(work))throw new PublicError(400,'必須項目と個人情報の取扱いへの同意を確認してください。');
  const id=crypto.randomUUID(),wall=data.get('wall');let wallKey=null;
  if(wall&&typeof wall!=='string'&&wall.size){
    if(wall.type!=='image/webp'||wall.size>2_000_000)throw new PublicError(400,'写真を変換し直してください。');
    const image=new Uint8Array(await wall.arrayBuffer());webpDimensions(image);wallKey=`wall-previews/${id}.webp`;
    await env.VIEWING_IMAGES.put(wallKey,image,{httpMetadata:{contentType:'image/webp',contentDisposition:'attachment; filename="wall-preview.webp"'},customMetadata:{expires:String(now+90*86400)}});
  }
  try{await env.EDITION_DB.prepare('INSERT INTO private_viewings(id,name,email,work_id,message,wall_key,created_at,expires_at,consent_version) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,name,email,work,inquiry,wallKey,now,now+90*86400,'2026-10-26-inquiry').run();}
  catch(e){if(wallKey)await env.VIEWING_IMAGES.delete(wallKey);throw e;}
  return {message:'ご相談を受け付けました。JAN STUDIOより、内容を確認してメールでご連絡します。',reference:id};
}
