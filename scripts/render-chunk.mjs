// Render one slice of a composition, so many machines (GitHub Actions matrix) can share a long video.
// usage: node scripts/render-chunk.mjs <compId> <index|audio> <count> <out>
//   index 0..count-1 -> silent mp4 of that frame slice;  "audio" -> the whole soundtrack as .aac
// env: GL (default swangle = CPU WebGL), PROPS (json inputProps), SCALE (default 1), CONCURRENCY, BROWSER (chrome exe, optional)
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";

const [id, which, count, output] = process.argv.slice(2);
const inputProps = JSON.parse(process.env.PROPS || "{}");
const chromiumOptions = { gl: process.env.GL || "swangle" };
const browserExecutable = process.env.BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, inputProps, chromiumOptions, browserExecutable });
const common = { composition, serveUrl, inputProps, chromiumOptions, browserExecutable, outputLocation: output, timeoutInMilliseconds: 180000 };
const t0 = Date.now();

if (which === "audio") {
  await renderMedia({ ...common, codec: "aac" });
} else {
  const n = composition.durationInFrames, i = Number(which), k = Number(count);
  const a = Math.floor((n * i) / k), b = Math.floor((n * (i + 1)) / k) - 1;
  if (b < a) { console.log(`chunk ${i}: no frames`); process.exit(0); }
  console.log(`chunk ${i}/${k}: frames ${a}-${b} of ${n}`);
  let last = 0;
  await renderMedia({
    ...common, codec: "h264", crf: 18, muted: true, frameRange: [a, b], scale: Number(process.env.SCALE || 1),
    concurrency: process.env.CONCURRENCY ? Number(process.env.CONCURRENCY) : null,
    onProgress: ({ renderedFrames }) => { if (renderedFrames - last >= 10) { last = renderedFrames; console.log(`  ${renderedFrames}/${b - a + 1} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`); } },
  });
}
console.log(`done ${output} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
