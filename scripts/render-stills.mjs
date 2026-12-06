// Render chosen frames of a composition as PNG stills (for look checks without rendering the whole video).
// usage: node scripts/render-stills.mjs <compId> <frames, e.g. "25,100,245"> <outDir>
// env: GL (default swangle = CPU WebGL), PROPS (json inputProps), SCALE (default 1)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";

const [id, frames, outDir] = process.argv.slice(2);
const inputProps = JSON.parse(process.env.PROPS || "{}");
const chromiumOptions = { gl: process.env.GL || "swangle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, inputProps, chromiumOptions });
for (const f of frames.split(",").map(Number)) {
  const output = path.join(outDir, `${id}_${String(f).padStart(4, "0")}.png`);
  await renderStill({ composition, serveUrl, inputProps, chromiumOptions, frame: f, output, scale: Number(process.env.SCALE || 1), timeoutInMilliseconds: 180000 });
  console.log("still", output);
}
