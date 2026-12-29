// Takes pictures of worktops from the running prototype, for checking against the shop's photos.
// node scripts/capture.mjs <folder> <view> [product ...]     views: corner, end, top, slab
// Needs Google Chrome, and the prototype running on port 3000.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [folder, view, ...asked] = process.argv.slice(2);
const all = JSON.parse(readFileSync(new URL("../src/lib/products.json", import.meta.url))).products.map((p) => p.id);
const ids = asked.length ? asked : all;
const home = mkdtempSync(join(tmpdir(), "worktops-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--user-data-dir=${home}`, "--no-first-run", "--use-angle=metal", "--enable-gpu", "--hide-scrollbars", "--remote-debugging-port=0", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((ok) => chrome.stderr.on("data", (d) => { const m = /127\.0\.0\.1:(\d+)/.exec(String(d)); if (m) ok(m[1]); }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const waiting = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)(m); waiting.delete(m.id); } };
const ask = (method, params = {}) => new Promise((ok) => { waiting.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async (expression) => (await ask("Runtime.evaluate", { expression, returnByValue: true })).result?.result?.value;

await ask("Emulation.setDeviceMetricsOverride", { width: 800, height: 800, deviceScaleFactor: 1.5, mobile: false });
await ask("Page.enable");
for (const id of ids) {
  await ask("Page.navigate", { url: `http://localhost:3000/compare?p=${id}&view=${view}&bare` });
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    await wait(120);
    ready = (await run("document.body && document.body.dataset.shown")) === id;
  }
  await wait(450);
  const shot = await ask("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(folder, `${id}__${view}.png`), Buffer.from(shot.result.data, "base64"));
  if (!ready) console.log("not ready:", id);
}
ws.close();
chrome.kill();
await wait(400);
rmSync(home, { recursive: true, force: true });
