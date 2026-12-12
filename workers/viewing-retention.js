// Separate scheduled Worker. Bind EDITION_DB and private VIEWING_IMAGES, then add a daily Cron.
export async function purgeExpired(env,now=Math.floor(Date.now()/1000)){
  const {results}=await env.EDITION_DB.prepare('SELECT id,wall_key FROM private_viewings WHERE expires_at <= ? LIMIT 100').bind(now).all();
  for(const row of results){
    if(row.wall_key)await env.VIEWING_IMAGES.delete(row.wall_key);
    await env.EDITION_DB.prepare('DELETE FROM private_viewings WHERE id=? AND expires_at <= ?').bind(row.id,now).run();
  }
  return results.length;
}
export default {async scheduled(_controller,env,context){context.waitUntil(purgeExpired(env));}};
