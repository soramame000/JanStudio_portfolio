export async function onRequest(context){
  const response=await context.next();
  const headers=new Headers(response.headers);
  headers.set('Cache-Control','no-store');
  headers.set('Referrer-Policy','no-referrer');
  headers.set('X-Robots-Tag','noindex, nofollow');
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('X-Frame-Options','DENY');
  return new Response(response.body,{status:response.status,headers});
}
