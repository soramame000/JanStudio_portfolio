import { editionAmount } from './edition-policy.js';
import { PublicError } from './http.js';
export const nowSeconds=()=>Math.floor(Date.now()/1000);
export async function ensureLedger(db,config,work){
  const existing=await db.prepare('SELECT * FROM edition_catalog WHERE work_id=?').bind(work.id).first();
  if(existing){
    if(existing.fingerprint!==work.fingerprint||existing.edition_limit!==config.edition.limit)throw new PublicError(409,'エディションの設定を確認中です。受付の再開までお待ちください。');
    return;
  }
  const statements=[db.prepare('INSERT OR IGNORE INTO edition_catalog(work_id,fingerprint,edition_limit) VALUES(?,?,?)').bind(work.id,work.fingerprint,config.edition.limit)];
  for(let n=1;n<=config.edition.limit;n++)statements.push(db.prepare("INSERT OR IGNORE INTO editions(work_id,number) SELECT ?,? WHERE EXISTS(SELECT 1 FROM edition_catalog WHERE work_id=? AND fingerprint=? AND edition_limit=?)").bind(work.id,n,work.id,work.fingerprint,config.edition.limit));
  await db.batch(statements);
  const stored=await db.prepare('SELECT * FROM edition_catalog WHERE work_id=?').bind(work.id).first();
  if(stored.fingerprint!==work.fingerprint||stored.edition_limit!==config.edition.limit)throw new PublicError(409,'エディションの設定を確認中です。受付の再開までお待ちください。');
}
export async function editionState(db,config,work){
  const {results}=await db.prepare('SELECT number,state FROM editions WHERE work_id=? ORDER BY number').bind(work.id).all();
  const next=results.find(r=>r.state==='available')?.number||null;
  return {ready:true,limit:config.edition.limit,artistProofs:config.edition.artistProofs,next,amount:next?editionAmount(config.edition,next):null,collected:results.filter(r=>r.state==='collected').length,numbers:{collected:results.filter(r=>r.state==='collected').map(r=>r.number),reserved:results.filter(r=>r.state==='reserved').map(r=>r.number)}};
}
export async function reserveEdition(db,config,work,size,input,mode,now=nowSeconds()){
  const old=await db.prepare('SELECT * FROM reservations WHERE id=?').bind(input.requestId).first();
  if(old){if(old.work_id!==work.id||old.size_id!==size.id||old.fingerprint!==work.fingerprint||old.mode!==mode)throw new PublicError(409,'お手続きの内容が変わっています。ページを再読み込みしてください。');return old;}
  if(!Number.isInteger(input.expectedNumber)||input.expectedNumber<1||input.expectedNumber>config.edition.limit||input.expectedAmount!==editionAmount(config.edition,input.expectedNumber))throw new PublicError(409,'現在のエディション価格を再確認してください。');
  const amount=editionAmount(config.edition,input.expectedNumber),id=input.requestId;
  // A zero-row UPDATE is not a failed D1 batch. INSERT depends on this exact hold.
  await db.batch([
    db.prepare("UPDATE editions SET state='reserved',reservation_id=? WHERE work_id=? AND number=(SELECT MIN(number) FROM editions WHERE work_id=? AND state='available') AND number=? AND state='available' AND NOT EXISTS(SELECT 1 FROM reservations WHERE id=?)").bind(id,work.id,work.id,input.expectedNumber,id),
    // One hour leaves room for Customer creation/network latency above Stripe's
    // 30-minute minimum, while keeping retry parameters immutable.
    db.prepare("INSERT OR IGNORE INTO reservations(id,work_id,number,size_id,amount,shipping_amount,fingerprint,status,mode,created_at,expires_at,updated_at) SELECT ?,work_id,number,?,?,?,?, 'creating',?,?,?,? FROM editions WHERE reservation_id=? AND state='reserved'").bind(id,size.id,amount,config.shipping.amount,work.fingerprint,mode,now,now+3600,now,id)
  ]);
  const reservation=await db.prepare('SELECT * FROM reservations WHERE id=?').bind(id).first();
  if(!reservation)throw new PublicError(409,'エディションの状況が変わりました。最新の価格と番号を確認して、再度お手続きください。');
  if(reservation.work_id!==work.id||reservation.size_id!==size.id)throw new PublicError(409,'お手続きの内容を再確認してください。');
  return reservation;
}
export async function releaseRejected(db,reservation,now=nowSeconds()){
  await db.batch([
    db.prepare("UPDATE reservations SET status='failed',updated_at=? WHERE id=? AND checkout_id IS NULL AND status='creating'").bind(now,reservation.id),
    db.prepare("UPDATE editions SET state='available',reservation_id=NULL WHERE reservation_id=? AND state='reserved' AND EXISTS(SELECT 1 FROM reservations WHERE id=? AND status='failed' AND checkout_id IS NULL)").bind(reservation.id,reservation.id)
  ]);
}
export function verifySession(session,reservation){
  const m=session.metadata||{};
  const total=reservation.amount+reservation.shipping_amount;
  // Shipping may still be unselected in an unpaid, unfinished Checkout. This
  // exception can never confirm a payment: paid/complete requires the full total.
  const awaitingShipping=session.payment_status==='unpaid'&&['open','expired'].includes(session.status)&&session.amount_total===reservation.amount;
  const amounts=session.amount_subtotal===reservation.amount&&(session.amount_total===total||awaitingShipping);
  return amounts&&session.id===reservation.checkout_id&&session.mode==='payment'&&session.livemode===(reservation.mode==='live')&&session.currency==='jpy'&&session.client_reference_id===reservation.id&&m.reservation_id===reservation.id&&m.work_id===reservation.work_id&&m.edition===String(reservation.number)&&m.size===reservation.size_id&&m.fingerprint===reservation.fingerprint;
}
export async function applySession(db,session,reservation,eventId=null,now=nowSeconds()){
  if(!verifySession(session,reservation))throw new PublicError(409,'決済とエディションの照合が必要です。JAN STUDIOへご連絡ください。');
  const statements=[];
  if(eventId)statements.push(db.prepare('INSERT OR IGNORE INTO stripe_events(id,checkout_id,received_at) VALUES(?,?,?)').bind(eventId,session.id,now));
  if(session.payment_status==='paid'){
    statements.push(db.prepare("UPDATE reservations SET status='paid',updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM editions WHERE reservation_id=? AND state IN ('reserved','collected'))").bind(now,reservation.id,reservation.id));
    statements.push(db.prepare("UPDATE editions SET state='collected' WHERE reservation_id=? AND state='reserved' AND EXISTS(SELECT 1 FROM reservations WHERE id=? AND status='paid')").bind(reservation.id,reservation.id));
  }else if(session.status==='expired'){
    statements.push(db.prepare("UPDATE reservations SET status='expired',updated_at=? WHERE id=? AND status IN ('creating','open')").bind(now,reservation.id));
    statements.push(db.prepare("UPDATE editions SET state='available',reservation_id=NULL WHERE reservation_id=? AND state='reserved' AND EXISTS(SELECT 1 FROM reservations WHERE id=? AND status='expired')").bind(reservation.id,reservation.id));
  }else if(session.status==='complete'){
    // A completed bank-transfer session may still be unpaid. Never release it on a TTL.
    statements.push(db.prepare("UPDATE reservations SET status='pending',updated_at=? WHERE id=? AND status IN ('creating','open','review')").bind(now,reservation.id));
  }
  if(statements.length)await db.batch(statements);
  const current=await db.prepare('SELECT status FROM reservations WHERE id=?').bind(reservation.id).first();
  if(session.payment_status==='paid'&&current.status!=='paid')throw new PublicError(409,'入金と限定枠の確認が必要です。JAN STUDIOへご連絡ください。');
  return current.status;
}
export async function reconcileExpired(db,work,stripe,now=nowSeconds()){
  const {results}=await db.prepare("SELECT * FROM reservations WHERE work_id=? AND status IN ('creating','open') AND expires_at<? LIMIT 10").bind(work.id,now).all();
  for(const reservation of results){
    if(!reservation.checkout_id){await db.prepare("UPDATE reservations SET status='review',updated_at=? WHERE id=? AND status='creating'").bind(now,reservation.id).run();continue;}
    // Stripe is the payment source of truth. An unavailable API must not free a hold.
    const session=await stripe('checkout/sessions/'+reservation.checkout_id);
    await applySession(db,session,reservation,null,now);
  }
}
