// Rick 2D look sheet on http://127.0.0.1:5181 (re-bundles main.ts on every page load). The page POSTs its canvas to
// /save, which writes out/rick2d/sheet.png.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.join(dir, "../..");
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "POST" && url.pathname === "/save") {
    let body = ""; req.on("data", (c) => (body += c));
    req.on("end", () => {
      const out = path.join(root, "out", "rick2d"); fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, "sheet.png"), Buffer.from(body.replace(/^data:image\/png;base64,/, ""), "base64"));
      res.end("saved");
    });
    return;
  }
  if (url.pathname !== "/") { res.writeHead(404); res.end(); return; }
  try {
    const r = await build({ entryPoints: [path.join(dir, "main.ts")], bundle: true, write: false, format: "iife", target: "es2020" });
    const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(`<!doctype html><html><body style="margin:0;background:#888"><canvas id="c" width="1800" height="2200"></canvas><script>${js}
fetch("/save", { method: "POST", body: document.getElementById("c").toDataURL("image/png") }).then(() => document.title = "saved");</script></body></html>`);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(5181, "127.0.0.1", () => console.log("rick2d sheet on http://127.0.0.1:5181"));
