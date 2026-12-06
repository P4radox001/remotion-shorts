// Serve the character tuner on http://localhost:5179 (rebuilds index.html first)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const dir = path.dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [path.join(dir, "build.mjs")], { stdio: "inherit", cwd: path.join(dir, "../..") });
http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(fs.readFileSync(path.join(dir, "index.html")));
}).listen(5179, () => console.log("char tuner on http://localhost:5179"));
