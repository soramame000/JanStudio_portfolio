import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { request } from "node:http";

test("管理アプリの空きポート起動・CSRF・プレビューの非公開データ分離・終了", { timeout: 15000 }, async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL("../tools/studio/server.mjs", import.meta.url))], {
    env: { ...process.env, STUDIO_PORT: "0", STUDIO_APP_INSTANCE: "studio-integration-test", STUDIO_PARENT_PID: String(process.pid) },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  try {
    const ready = await new Promise((resolve, reject) => {
      let output = "";
      child.once("error", reject);
      child.once("exit", () => reject(new Error(`管理サーバーが停止しました: ${stderr}`)));
      child.stdout.on("data", (chunk) => {
        output += chunk;
        const line = output.split("\n").find((item) => item.startsWith("JANSTUDIO_READY "));
        if (line) resolve(JSON.parse(line.slice(16)));
      });
    });
    assert.equal(ready.instance, "studio-integration-test");
    const origin = `http://127.0.0.1:${ready.port}`;
    const runtime = await (await fetch(`${origin}/api/runtime`)).json();
    assert.equal(runtime.mode, "desktop");
    assert.notEqual(new URL(runtime.previewUrl).port, String(ready.port));
    const foreignHostStatus = await new Promise((resolve, reject) => {
      const req = request(origin, { headers: { Host: "example.com" } }, (response) => { response.resume(); resolve(response.statusCode); });
      req.once("error", reject); req.end();
    });
    assert.equal(foreignHostStatus, 403);
    assert.equal((await fetch(`${origin}/api/save`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "X-Studio-Token": "incorrect" }, body: "{}" })).status, 403);
    assert.equal((await fetch(`${origin}/api/save`, { method: "POST", headers: { Origin: "https://example.com", "Content-Type": "application/json" }, body: "{}" })).status, 403);
    assert.equal((await fetch(new URL("works", runtime.previewUrl))).status, 200);
    for (const pathname of ["api/catalog", "api/runtime", "content/shop.json", "content/gallery.json", "tools/studio/server.mjs", "studio.js", ".env", "%2e%2e%2fcontent/shop.json"]) {
      assert.equal((await fetch(new URL(pathname, runtime.previewUrl))).status, 404, pathname);
    }
    assert.equal((await fetch(new URL("journal", runtime.previewUrl), { redirect: "manual" })).status, 302);
    child.kill("SIGTERM");
    await once(child, "exit");
    await assert.rejects(fetch(origin));
    await assert.rejects(fetch(runtime.previewUrl));
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  }
});
