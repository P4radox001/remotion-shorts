// Serve the character tuner on http://localhost:5179 (rebuilds index.html first).
// POST /save?name=x.png with a PNG data URL body writes out/tuner/x.png (snapshots for review).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.join(dir, "../..");
execFileSync(process.execPath, [path.join(dir, "build.mjs")], { stdio: "inherit", cwd: root });
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "POST" && url.pathname === "/save") {
    const name = path.basename(url.searchParams.get("name") || "shot.png").replace(/[^\w.-]/g, "_");
    let body = ""; req.on("data", (c) => (body += c));
    req.on("end", () => {
      const out = path.join(root, "out", "tuner"); fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, name), Buffer.from(body.replace(/^data:image\/png;base64,/, ""), "base64"));
      res.end("saved " + name);
    });
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(fs.readFileSync(path.join(dir, "index.html")));
}).listen(5179, () => console.log("char tuner on http://localhost:5179"));
