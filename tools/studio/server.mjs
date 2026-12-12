import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { parseEnv } from "node:util";
import { ROOT, readCatalog, validateCatalog, validatePreviewFiles, validatePreviewBytes } from "../../scripts/catalog.mjs";
import { buildSite } from "../../scripts/build-site.mjs";
import { readShop, validateShop } from "../../scripts/commerce.mjs";
import { startPreview } from "./preview.mjs";

// The desktop app launches without shell environment variables. Keep this
// connection file local, ignored by Git, and outside the public build.
let connection = {};
try { connection = parseEnv(await fs.readFile(path.join(ROOT, '.studio-connection.env'), 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw new Error('相談台帳の接続設定を読み込めません。'); }
const remoteOrigin = process.env.STUDIO_REMOTE_ORIGIN || connection.STUDIO_REMOTE_ORIGIN;
const remoteToken = process.env.STUDIO_ADMIN_API_TOKEN || connection.STUDIO_ADMIN_API_TOKEN;

let port = Number(process.env.STUDIO_PORT || 8791);
if (!Number.isInteger(port) || (port !== 0 && port < 1024) || port > 65535) throw new Error("STUDIO_PORTが正しくありません。");
const instance = process.env.STUDIO_APP_INSTANCE || "";
const hosts = new Set();
const token = randomBytes(32).toString("hex");
let writing = false;
await buildSite();
const preview = await startPreview(ROOT);
const previewUrl = `http://127.0.0.1:${preview.address().port}/`;
const common = { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Cross-Origin-Resource-Policy": "same-origin", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'self'; img-src 'self' blob:; script-src 'self'; style-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'" };
const send = (res, status, data, type = "application/json; charset=utf-8") => { res.writeHead(status, { ...common, "Content-Type": type }); res.end(typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };
async function body(req) {
  let length = 0; const chunks = [];
  for await (const chunk of req) { length += chunk.length; if (length > 12_000_000) throw new Error("データが大きすぎます。"); chunks.push(chunk); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function atomicWrite(name, value) {
  const file = path.join(ROOT, "content", `${name}.json`);
  const temp = `${file}.tmp`;
  await fs.writeFile(temp, JSON.stringify(value, null, 2) + "\n");
  await fs.rename(temp, file);
}
const server = http.createServer(async (req, res) => {
  if (!hosts.has(req.headers.host) || req.headers["sec-fetch-site"] === "cross-site") return send(res, 403, { error: "このパソコンの管理画面から操作してください。" });
  let pathname;
  try { pathname = new URL(req.url, `http://${req.headers.host}`).pathname; } catch { return send(res, 400, { error: "URLが正しくありません。" }); }
  try {
    if (req.method === "GET") {
      if (pathname === "/api/runtime") return send(res, 200, { mode: instance ? "desktop" : "browser", previewUrl });
      if (pathname === "/api/catalog") return send(res, 200, { ...await readCatalog(), shop: await readShop() });
      if (pathname === "/api/viewings" || /^\/api\/viewings\/[a-f0-9-]{36}\/wall$/.test(pathname)) {
        const remote = remoteOrigin;
        const secret = remoteToken;
        if (remote !== "https://janstudio.app" || !secret) return send(res, 503, { error: "非公開の受付台帳は未接続です。接続設定後に相談が表示されます。" });
        const suffix = pathname.slice("/api/viewings".length);
        const response = await fetch(`${remote}/api/admin/viewings${suffix}`, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15000), redirect: "error" });
        if (!response.ok) return send(res, 503, { error: "受付台帳との接続を確認してください。" });
        if (suffix) return send(res, 200, Buffer.from(await response.arrayBuffer()), "image/webp");
        return send(res, 200, await response.json());
      }
      if (pathname === "/") {
        const html = (await fs.readFile(path.join(ROOT, "tools/studio/index.html"), "utf8")).replace("__STUDIO_TOKEN__", token);
        return send(res, 200, html, "text/html; charset=utf-8");
      }
      if (["/studio.css", "/studio.js"].includes(pathname)) return send(res, 200, await fs.readFile(path.join(ROOT, "tools/studio", pathname.slice(1))), pathname.endsWith("css") ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8");
      if (/^\/assets\/previews\/[a-z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(pathname)) {
        const ext = path.extname(pathname).slice(1);
        return send(res, 200, await fs.readFile(path.join(ROOT, pathname.slice(1))), `image/${ext === "jpg" ? "jpeg" : ext}`);
      }
      return send(res, 404, { error: "ページが見つかりません。" });
    }
    if (req.method !== "POST" || !["/api/save", "/api/preview"].includes(pathname)) return send(res, 405, { error: "使用できない操作です。" });
    if (req.headers.origin !== `http://${req.headers.host}` || req.headers["x-studio-token"] !== token || !req.headers["content-type"]?.startsWith("application/json")) return send(res, 403, { error: "管理画面を開き直してください。" });
    if (writing) return send(res, 409, { error: "保存中です。完了してからもう一度お試しください。" });
    writing = true;
    try {
      const data = await body(req);
      if (pathname === "/api/preview") {
        if (typeof data.base64 !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(data.base64)) throw new Error("画像データが正しくありません。");
        const bytes = Buffer.from(data.base64, "base64");
        const { width, height, type } = validatePreviewBytes(bytes);
        const name = `p-${createHash("sha256").update(bytes).digest("hex").slice(0, 24)}.${type === "jpeg" ? "jpg" : type}`;
        await fs.writeFile(path.join(ROOT, "assets/previews", name), bytes);
        return send(res, 200, { url: `/assets/previews/${name}`, width, height });
      }
      const { gallery, collection } = validateCatalog(data.gallery, data.collection);
      const shop = validateShop(data.shop);
      await validatePreviewFiles(gallery, collection);
      const previous = { ...await readCatalog(), shop: await readShop() };
      try {
        await atomicWrite("gallery", gallery); await atomicWrite("collection", collection); await atomicWrite("shop", shop);
        const result = await buildSite();
        return send(res, 200, { ...result, message: "保存し、公開用ファイルを更新しました。本番サイトへの公開はまだ行っていません。" });
      } catch (error) {
        await atomicWrite("gallery", previous.gallery); await atomicWrite("collection", previous.collection); await atomicWrite("shop", previous.shop);
        await buildSite();
        throw error;
      }
    } finally { writing = false; }
  } catch (error) {
    send(res, error.code === "ENOENT" ? 404 : 400, { error: error.code === "ENOENT" ? "ファイルが見つかりません。" : error.message });
  }
});
server.on("error", (error) => { console.error(error.code === "EADDRINUSE" ? "管理画面はすでに起動しています。" : "管理画面を起動できませんでした。"); preview.close(); process.exitCode = 1; });
server.listen(port, "127.0.0.1", () => {
  port = server.address().port;
  hosts.add(`127.0.0.1:${port}`); hosts.add(`localhost:${port}`);
  if (instance) console.log(`JANSTUDIO_READY ${JSON.stringify({ instance, port, previewUrl })}`);
  else console.log(`写真の管理画面: http://127.0.0.1:${port}\n保存済みサイト: ${previewUrl}\nこのパソコンだけで動作します。終了: Ctrl+C`);
});
function stop() { server.close(); preview.close(); process.exit(0); }
process.on("SIGTERM", stop); process.on("SIGINT", stop);
const parent = Number(process.env.STUDIO_PARENT_PID);
if (instance && Number.isInteger(parent) && parent > 1) setInterval(() => { try { process.kill(parent, 0); } catch { stop(); } }, 2000).unref();
