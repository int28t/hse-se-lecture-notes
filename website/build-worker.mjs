import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { relative, join } from "node:path";
import { createHash } from "node:crypto";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const mark = await loadImage(
  Buffer.from(
    readFileSync("mark.svg", "utf8").replace(
      "<svg ",
      '<svg width="512" height="512" ',
    ),
  ),
);
for (const size of [192, 512]) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#edf3ff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(mark, size * 0.15, size * 0.15, size * 0.7, size * 0.7);
  writeFileSync("dist/icon-" + size + ".png", canvas.toBuffer("image/png"));
}
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) =>
    relative("dist", join(f.parentPath, f.name)).replaceAll("\\", "/"),
  )
  .filter(
    (f) =>
      !f.startsWith("pdf/") &&
      !f.includes("LICENSE") &&
      !f.endsWith(".txt") &&
      f !== "sw.js",
  )
  .sort();
const worker = readFileSync("service-worker.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const f of files) hash.update(f).update(readFileSync("dist/" + f));
writeFileSync(
  "dist/sw.js",
  `const version="${hash.digest("hex").slice(0, 16)}", files=${JSON.stringify(files)};\n` +
    worker,
);
