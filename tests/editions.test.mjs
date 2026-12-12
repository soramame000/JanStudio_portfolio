import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';
import { ensureLedger, reserveEdition, editionState, applySession, reconcileExpired } from '../functions/_lib/ledger.js';
import { handleApi, checkoutReady } from '../functions/_lib/api.js';
import { sessionParameters, verifyWebhook, StripeError } from '../functions/_lib/stripe.js';
import { webpDimensions } from '../functions/_lib/viewing.js';
const schema=await fs.readFile(new URL('../migrations/0001_editions.sql',import.meta.url),'utf8');
function database(){const sqlite=new DatabaseSync(':memory:');sqlite.exec(schema);const wrapper={prepare(sql){const bound={sql,values:[],bind(...values){return {...bound,values};},async first(){return sqlite.prepare(sql).get(...this.values)||null;},async all(){return {results:sqlite.prepare(sql).all(...this.values)};},async run(){return sqlite.prepare(sql).run(...this.values);}};return bound;},async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(s=>({results:sqlite.prepare(s.sql).all(...s.values)}));sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};return wrapper;}
const config={origin:'https://janstudio.app',enabled:true,edition:{limit:5,artistProofs:2,tiers:[{from:1,to:2,amount:98000},{from:3,to:4,amount:135000},{from:5,to:5,amount:180000}]},sizes:[{id:'a4-framed',label:'A4・額装',paperWidthMm:210,paperHeightMm:297},{id:'a3-framed',label:'A3・額装',paperWidthMm:297,paperHeightMm:420},{id:'a3-plus-framed',label:'A3ノビ・額装',paperWidthMm:329,paperHeightMm:483}],shipping:{amount:1000},specification:{dispatch:'試験用発送条件'},works:[{id:'conjure',title:'Conjure',enabled:true,fingerprint:'unit-test-policy'}]};
const work=config.works[0],amount=n=>n<3?98000:n<5?135000:180000;
const input=n=>({requestId:crypto.randomUUID(),expectedNumber:n,expectedAmount:amount(n)});
const environment=db=>({EDITION_DB:db,STRIPE_SECRET_KEY:'sk_test_unit_fixture',STRIPE_WEBHOOK_SECRET:'whsec_unit_fixture',RATE_LIMIT_SECRET:'unit-rate-secret',ADMIN_API_TOKEN:'unit-admin-token',CHECKOUT_ENABLED:'true',ENVIRONMENT:'preview',STRIPE_MODE:'test',BANK_TRANSFER_ENABLED:'true'});
function payment(r,status='complete',paid='paid'){return {id:r.checkout_id,mode:'payment',livemode:false,currency:'jpy',amount_subtotal:r.amount,amount_total:r.amount+r.shipping_amount,client_reference_id:r.id,metadata:{reservation_id:r.id,work_id:r.work_id,edition:String(r.number),size:r.size_id,fingerprint:r.fingerprint},status,payment_status:paid};}
const request=(path,data)=>new Request('https://qa.janstudio-portfolio.pages.dev'+path,{method:data?'POST':'GET',headers:data?{Origin:'https://qa.janstudio-portfolio.pages.dev','Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
function mockStripe({pendingShipping=false}={}){const sessions=new Map(),customers=new Map();let count=0;let loseNext=false;return {sessions,lose(){loseNext=true;},async call(path,body,key){if(path==='customers'){if(!customers.has(key))customers.set(key,{id:'cus_Unit'+customers.size});return customers.get(key);}if(path==='checkout/sessions'){if(!sessions.has(key)){const id='cs_test_UnitSessionNumber'+(++count);sessions.set(key,{id,url:'https://checkout.stripe.com/c/pay/'+id,mode:'payment',livemode:false,status:'open',payment_status:'unpaid',currency:'jpy',amount_subtotal:body.line_items[0].price_data.unit_amount,amount_total:body.line_items[0].price_data.unit_amount+(pendingShipping?0:body.shipping_options[0].shipping_rate_data.fixed_amount.amount),metadata:body.metadata,client_reference_id:body.client_reference_id});}if(loseNext){loseNext=false;throw new StripeError();}return sessions.get(key);}return [...sessions.values()].find(s=>path.endsWith('/'+s.id));}};}

test('同時申込みでも同じ番号は1件だけ確保し、サイズ混在でも通常枠は5件、APは販売しない',async()=>{
 const db=database();await ensureLedger(db,config,work);
 const claims=await Promise.allSettled(Array.from({length:6},(_,i)=>reserveEdition(db,config,work,config.sizes[i%2],input(1),'test')));
 assert.equal(claims.filter(r=>r.status==='fulfilled').length,1);
 for(let n=2;n<=5;n++){const r=await reserveEdition(db,config,work,config.sizes[n%2],input(n),'test');assert.equal(r.amount,amount(n));}
 await assert.rejects(reserveEdition(db,config,work,config.sizes[0],input(5),'test'));
 const state=await editionState(db,config,work);assert.equal(state.next,null);assert.equal(state.numbers.reserved.length,5);assert.equal(state.collected,0);
 const {results}=await db.prepare('SELECT * FROM editions').all();assert.equal(results.length,5);
});
test('同一のお手続き番号の再送は二重確保せず、設定変更で既存台帳をリセットしない',async()=>{
 const db=database();await ensureLedger(db,config,work);const data=input(1);const [a,b]=await Promise.all([reserveEdition(db,config,work,config.sizes[0],data,'test'),reserveEdition(db,config,work,config.sizes[0],data,'test')]);assert.equal(a.id,b.id);assert.ok(a.expires_at-a.created_at>1800);
 await assert.rejects(ensureLedger(db,config,{...work,fingerprint:'changed-policy'}));assert.equal((await editionState(db,config,work)).numbers.reserved.length,1);
});
test('銀行振込 completed+unpaid は確保のまま、後日の入金・重複通知で1部だけ収蔵済みにする',async()=>{
 const db=database();await ensureLedger(db,config,work);let r=await reserveEdition(db,config,work,config.sizes[1],input(1),'test',1000);r={...r,checkout_id:'cs_test_BankUnitSession'};await db.prepare("UPDATE reservations SET checkout_id=?,status='open' WHERE id=?").bind(r.checkout_id,r.id).run();
 await applySession(db,payment(r,'complete','unpaid'),r,'evt_UnitPending',1010);await reconcileExpired(db,work,async()=>payment(r,'complete','unpaid'),999999);
 assert.equal((await editionState(db,config,work)).numbers.reserved.length,1);assert.equal((await db.prepare('SELECT status FROM reservations WHERE id=?').bind(r.id).first()).status,'pending');
 for(let i=0;i<3;i++)await applySession(db,payment(r),r,'evt_UnitPaid',1000000+i);
 const state=await editionState(db,config,work);assert.equal(state.collected,1);assert.deepEqual(state.numbers.collected,[1]);
 await applySession(db,payment(r,'expired','unpaid'),r,'evt_OldExpired',1000010);assert.equal((await editionState(db,config,work)).collected,1);
});
test('期限切れはStripeを再取得してから解放し、入金済みや接続不明の枠を再販しない',async()=>{
 const db=database();await ensureLedger(db,config,work);let r=await reserveEdition(db,config,work,config.sizes[0],input(1),'test',100);r.checkout_id='cs_test_ExpireUnitSession';await db.prepare("UPDATE reservations SET checkout_id=?,status='open' WHERE id=?").bind(r.checkout_id,r.id).run();
 await assert.rejects(reconcileExpired(db,work,async()=>{throw Error('offline');},5000));assert.equal((await editionState(db,config,work)).numbers.reserved.length,1);
 await reconcileExpired(db,work,async()=>payment(r,'complete','paid'),5000);assert.equal((await editionState(db,config,work)).collected,1);
 const r2=await reserveEdition(db,config,work,config.sizes[0],input(2),'test',100);await db.prepare("UPDATE reservations SET checkout_id=?,status='open' WHERE id=?").bind('cs_test_ExpireUnitSession2',r2.id).run();r2.checkout_id='cs_test_ExpireUnitSession2';await reconcileExpired(db,work,async()=>payment(r2,'expired','unpaid'),5000);assert.equal((await editionState(db,config,work)).next,2);
});
test('金額・通貨・署名・期限が一致しない通知を拒否する',async()=>{
 const db=database();await ensureLedger(db,config,work);const r=await reserveEdition(db,config,work,config.sizes[0],input(1),'test');r.checkout_id='cs_test_WrongAmount';await db.prepare('UPDATE reservations SET checkout_id=? WHERE id=?').bind(r.checkout_id,r.id).run();await assert.rejects(applySession(db,{...payment(r),amount_total:1},r));assert.equal((await editionState(db,config,work)).collected,0);
 const raw=new TextEncoder().encode('{"id":"evt_Unit"}'),t=Math.floor(Date.now()/1000),sig=createHmac('sha256','secret').update(t+'.'+new TextDecoder().decode(raw)).digest('hex');
 assert.equal((await verifyWebhook(new Request(config.origin,{headers:{'Stripe-Signature':`t=${t},v1=${sig}`}}),'secret',raw)).id,'evt_Unit');
 await assert.rejects(verifyWebhook(new Request(config.origin,{headers:{'Stripe-Signature':`t=${t},v1=${'0'.repeat(64)}`}}),'secret',raw));
 await assert.rejects(verifyWebhook(new Request(config.origin,{headers:{'Stripe-Signature':`t=${t-400},v1=${sig}`}}),'secret',raw));
});
test('Checkoutの応答が失われても再送で同じSessionを復旧し、顧客の個人情報を返さない',async()=>{
 const db=database(),env=environment(db),stripe=mockStripe(),data={...input(1),work:'conjure',size:'a4-framed',consent:true};stripe.lose();
 assert.equal((await handleApi(request('/api/checkout',data),env,config,stripe.call)).status,503);
 const retry=await handleApi(request('/api/checkout',data),env,config,stripe.call);assert.equal(retry.status,200);assert.match((await retry.json()).url,/checkout.stripe.com/);assert.equal(stripe.sessions.size,1);assert.equal((await editionState(db,config,work)).numbers.reserved.length,1);
 const session=[...stripe.sessions.values()][0];session.status='complete';session.payment_status='paid';session.customer_details={email:'private@example.invalid',address:{line1:'PRIVATE'}};
 const collector=await handleApi(request('/api/collector?session_id='+session.id),env,config,stripe.call);const body=await collector.text();assert.equal(collector.headers.get('Cache-Control'),'no-store');assert.ok(!body.includes('private@example.invalid'));assert.ok(!body.includes('PRIVATE'));assert.match(body,/"paid":true/);
});
test('提供条件・接続未完了では決済とフォームを閉じ、偽Originの申込を拒否する',async()=>{
 const db=database(),env=environment(db);assert.equal(checkoutReady(env,{...config,enabled:false}),false);assert.equal(checkoutReady({...env,ENVIRONMENT:'production'},config),false);
 assert.equal((await handleApi(request('/api/checkout',{}),{ENVIRONMENT:'preview'},config)).status,503);
 const foreign=new Request(config.origin+'/api/checkout',{method:'POST',headers:{Origin:'https://evil.invalid','Content-Type':'application/json'},body:'{}'});assert.equal((await handleApi(foreign,env,config)).status,403);
 assert.equal((await handleApi(request('/api/private-viewing',{}),{ENVIRONMENT:'preview'},config)).status,503);
 assert.equal((await handleApi(request('/api/admin/viewings'),env,config)).status,401);
 const productionStatus=await handleApi(new Request(config.origin+'/api/status'),env,config);assert.equal((await productionStatus.json()).checkout,false);
});
test('Stripeパラメータは現行API、事前Customer、金額固定、国内配送、銀行振込、署名付き台帳番号を使う',()=>{
 const r={id:'unit',number:3,amount:135000,shipping_amount:1000,fingerprint:'fingerprint',expires_at:1234567890};
 const p=sessionParameters(config,work,config.sizes[1],r,'cus_Unit',{BANK_TRANSFER_ENABLED:'true'});
 assert.equal(p.ui_mode,'hosted_page');assert.equal(p.payment_method_types,undefined);assert.deepEqual(p.allowed_payment_method_types,['card','customer_balance']);assert.equal(p.customer,'cus_Unit');assert.equal(p.line_items[0].price_data.unit_amount,135000);assert.equal(p.line_items[0].quantity,1);assert.deepEqual(p.shipping_address_collection.allowed_countries,['JP']);assert.match(p.success_url,/welcome-collector\?session_id=\{CHECKOUT_SESSION_ID\}/);assert.equal(p.invoice_creation,undefined);
});
test('壁面の送信は非公開保存し、拒否された形式・同意なし・PII取得には成功を返さない',async()=>{
 const db=database(),objects=new Map(),bucket={async put(k,v){objects.set(k,v);},async delete(k){objects.delete(k);}};const env={...environment(db),VIEWING_ENABLED:'true',VIEWING_RETENTION_ENABLED:'true',VIEWING_IMAGES:bucket};
 const data=new FormData();for(const [k,v] of Object.entries({name:'ローカル試験',email:'test@example.invalid',work:'conjure',message:'試験用',website:'',consent:'on'}))data.set(k,v);
 const submit=()=>new Request(config.origin+'/api/private-viewing',{method:'POST',headers:{Origin:config.origin},body:data});
 assert.equal((await handleApi(submit(),env,config)).status,201);assert.equal((await db.prepare('SELECT count(*) AS n FROM private_viewings').first()).n,1);assert.equal(objects.size,0);
 data.delete('consent');assert.equal((await handleApi(submit(),env,config)).status,400);assert.equal((await db.prepare('SELECT count(*) AS n FROM private_viewings').first()).n,1);
 assert.throws(()=>webpDimensions(new TextEncoder().encode('<svg>not an image</svg>')));
});

test('署名付きWebhook経由でも未入金を確定せず、入金・重複・順不同の通知で二重販売しない',async()=>{
 const db=database(),env=environment(db),stripe=mockStripe(),data={...input(1),work:'conjure',size:'a3-framed',consent:true};
 assert.equal((await handleApi(request('/api/checkout',data),env,config,stripe.call)).status,200);
 const session=[...stripe.sessions.values()][0];session.status='complete';
 const eventRequest=(eventId,type)=>{const raw=JSON.stringify({id:eventId,type,data:{object:{id:session.id}}}),t=Math.floor(Date.now()/1000),sig=createHmac('sha256',env.STRIPE_WEBHOOK_SECRET).update(t+'.'+raw).digest('hex');return new Request(config.origin+'/api/stripe-webhook',{method:'POST',headers:{'Stripe-Signature':`t=${t},v1=${sig}`},body:raw});};
 assert.equal((await handleApi(eventRequest('evt_UnitCompleted','checkout.session.completed'),env,config,stripe.call)).status,200);assert.equal((await editionState(db,config,work)).collected,0);
 session.payment_status='paid';
 for(const [id,type] of [['evt_UnitSucceeded','checkout.session.async_payment_succeeded'],['evt_UnitSucceeded','checkout.session.async_payment_succeeded'],['evt_UnitCompleted','checkout.session.completed']])assert.equal((await handleApi(eventRequest(id,type),env,config,stripe.call)).status,200);
 assert.equal((await editionState(db,config,work)).collected,1);assert.equal((await db.prepare('SELECT count(*) AS n FROM stripe_events').first()).n,2);
});
test('壁面画像はprivate keyだけで保存し、保存期限を過ぎた相談情報と一緒に削除する',async()=>{
 const {purgeExpired}=await import('../workers/viewing-retention.js');const db=database(),objects=new Map();const env={...environment(db),VIEWING_ENABLED:'true',VIEWING_RETENTION_ENABLED:'true',VIEWING_IMAGES:{async put(k,v){objects.set(k,v);},async delete(k){objects.delete(k);}}};
 const bytes=await fs.readFile(new URL('../assets/img/private-viewing-room.webp',import.meta.url));assert.equal(webpDimensions(bytes).width,1536);
 const data=new FormData();for(const [k,v] of Object.entries({name:'ローカル画像試験',email:'test@example.invalid',work:'conjure',message:'試験',website:'',consent:'on'}))data.set(k,v);data.set('wall',new Blob([bytes],{type:'image/webp'}),'wall.webp');
 const response=await handleApi(new Request(config.origin+'/api/private-viewing',{method:'POST',headers:{Origin:config.origin},body:data}),env,config);assert.equal(response.status,201);assert.equal(objects.size,1);assert.match([...objects.keys()][0],/^wall-previews\/[a-f0-9-]{36}\.webp$/);assert.ok(!(await response.text()).includes('wall-previews'));
 assert.equal(await purgeExpired(env,Math.floor(Date.now()/1000)+91*86400),1);assert.equal(objects.size,0);assert.equal((await db.prepare('SELECT count(*) AS n FROM private_viewings').first()).n,0);
});

test('支払前の送料未選択ではCheckoutを開けるが、入金確定には送料を含む総額の一致が必要',async()=>{
 const db=database(),env=environment(db),stripe=mockStripe({pendingShipping:true}),data={...input(1),work:'conjure',size:'a4-framed',consent:true};
 const create=await handleApi(request('/api/checkout',data),env,config,stripe.call);assert.equal(create.status,200);
 const session=[...stripe.sessions.values()][0];assert.equal(session.amount_total,98000);session.status='complete';session.payment_status='paid';
 const receipt=()=>handleApi(request('/api/collector?session_id='+session.id),env,config,stripe.call);
 assert.equal((await receipt()).status,409);assert.equal((await editionState(db,config,work)).collected,0);
 session.amount_total=99000;assert.equal((await receipt()).status,200);assert.equal((await editionState(db,config,work)).collected,1);
});

test('相談のサイズ・用途・案内希望を保存し、エディションは確保しない',async()=>{
 const db=database(),env={...environment(db),VIEWING_ENABLED:'true',VIEWING_RETENTION_ENABLED:'true',VIEWING_IMAGES:{}};
 const data=new FormData();for(const [k,v] of Object.entries({name:'フォーム試験',email:'test@example.invalid',work:'conjure',size:'a3-plus-framed',usage:'business',purpose:'launch',message:'',consent:'on'}))data.set(k,v);
 const submit=()=>handleApi(new Request(config.origin+'/api/private-viewing',{method:'POST',headers:{Origin:config.origin},body:data}),env,config);
 const response=await submit();assert.equal(response.status,201);const receipt=await response.json();assert.match(receipt.reference,/^[a-f0-9-]{36}$/);
 const row=await db.prepare('SELECT * FROM private_viewings WHERE id=?').bind(receipt.reference).first();assert.match(row.message,/A3ノビ・額装/);assert.match(row.message,/法人・事業用の空間/);assert.match(row.message,/販売開始の案内を希望/);assert.equal(row.wall_key,null);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM reservations').first()).n,0);
 for(const [key,value] of [['size','a2-framed'],['usage','unknown'],['purpose','buy-now']]){const original=data.get(key);data.set(key,value);assert.equal((await submit()).status,400);data.set(key,original);}
 assert.equal((await db.prepare('SELECT count(*) AS n FROM private_viewings').first()).n,1);
});
