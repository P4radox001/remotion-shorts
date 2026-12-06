// Bundle the character tuner into one self-contained HTML file: tools/char-tuner/index.html
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const r = await build({ entryPoints: [path.join(dir, "main.ts")], bundle: true, write: false, format: "iife", target: "es2020", minify: true });
const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>Character tuner</title></head><body><script>${js}</script></body></html>`);
console.log("index.html", (js.length / 1024).toFixed(0) + " KB");
