// Build (separate process) and serve the viewer audit page on http://localhost:5181; the report appears as text.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const dir = path.dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [path.join(dir, "build.mjs")], { stdio: "inherit", cwd: path.join(dir, "../..") });
http.createServer((_, res) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); res.end(fs.readFileSync(path.join(dir, "index.html"))); })
  .listen(5181, () => console.log("audit on http://localhost:5181"));
