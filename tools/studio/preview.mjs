import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".webp": "image/webp", ".webm": "video/webm", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8" };

// Serve the generated public directory only. The editor and source data stay on
// the separate admin origin; preview scripts cannot use its session token.
export async function startPreview(root) {
  const publicRoot = await fs.realpath(path.join(root, "dist"));
  const server = http.createServer(async (req, res) => {
    const port = server.address().port;
    const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Cross-Origin-Resource-Policy": "same-origin", "Referrer-Policy": "no-referrer" };
    const finish = (code, text = "見つかりません。") => { res.writeHead(code, { ...headers, "Content-Type": "text/plain; charset=utf-8" }); res.end(text); };
    if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(req.headers.host)) return finish(403);
    if (!["GET", "HEAD"].includes(req.method)) return finish(405);
    try {
      let pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
      const legacy = { "/awards": "/works", "/contact": "/private-viewing", "/shop-info": "/legal", "/services": "/for-business", "/project": "/works", "/photographs": "/works" };
      const redirect = legacy[pathname] || (pathname.startsWith("/awards/") ? pathname.replace("/awards/", "/works/") : pathname.startsWith("/project/") ? "/works" : null);
      if (redirect) { res.writeHead(301, { ...headers, Location: redirect }); return res.end(); }
      if (pathname === "/api/status" || pathname.startsWith("/api/editions/")) { res.writeHead(200, { ...headers, "Content-Type": "application/json" }); return res.end(JSON.stringify(pathname === "/api/status" ? { checkout: false, viewing: false } : { ready: false, limit: 5, artistProofs: 2, next: null })); }
      if (pathname === "/journal" || pathname.startsWith("/journal/")) { res.writeHead(302, { ...headers, Location: "/works" }); return res.end(); }
      if (pathname.endsWith("/")) pathname += "index.html";
      else if (!path.extname(pathname)) pathname += ".html";
      const file = await fs.realpath(path.join(publicRoot, pathname));
      if (!file.startsWith(publicRoot + path.sep) || !types[path.extname(file)] || !(await fs.stat(file)).isFile()) return finish(404);
      const bytes = req.method === "HEAD" ? undefined : await fs.readFile(file);
      res.writeHead(200, { ...headers, "Content-Type": types[path.extname(file)] });
      res.end(bytes);
    } catch { finish(404); }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return server;
}
