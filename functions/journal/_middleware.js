// 一時休止。CMSの原稿は残し、古い記事URLからも作品展示へ案内する。
export function onRequest({ request }) {
  return new Response(null, { status: 302, headers: { Location: new URL("/works", request.url).href, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
