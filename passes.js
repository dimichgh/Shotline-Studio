import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { locate, total } from "./dist/model.js";
import { cameraData } from "./dist/cine.js";
const root = fileURLToPath(new URL(".", import.meta.url));
export async function passes(page, p, out, width = 640) {
  if (!Number.isInteger(width) || width % 2 || width < 160 || width > 3840)
    throw Error("Pass width must be even, 160–3840");
  let python = join(root, ".venv/bin/python");
  if (!existsSync(python)) python = "python3";
  try {
    execFileSync(python, ["-c", "import cv2,numpy"]);
  } catch {
    throw Error(
      "Install pass dependencies with uv venv --python 3.12 .venv && uv pip install -r requirements.txt",
    );
  }
  let dir = resolve(out),
    height =
      Math.round(width / p.aspect.split(":").reduce((a, b) => a / b) / 2) * 2,
    count = Math.round(total(p) * p.fps);
  mkdirSync(dir, { recursive: true });
  if (existsSync(join(dir, "manifest.json")) || existsSync(join(dir, "rgb")))
    throw Error("Use a new output directory for each pass sequence");
  for (let k of ["rgb", "raw"]) mkdirSync(join(dir, k));
  const frames = [];
  for (let i = 0; i < count; i++) {
    let [j, t] = locate(p, i / p.fps),
      [k, next] = locate(p, (i + 1) / p.fps),
      cut = j !== k || i === count - 1,
      s = p.shots[j];
    let data = await page.evaluate((opts) => window.shotline.pass(opts), {
      j,
      t,
      next: cut ? t : next,
      width,
      height,
    });
    let id = String(i).padStart(6, "0");
    writeFileSync(
      join(dir, "rgb", id + ".png"),
      Buffer.from(data.image.split(",")[1], "base64"),
    );
    writeFileSync(
      join(dir, "raw", id + ".gz"),
      Buffer.from(data.geometry, "base64"),
    );
    frames.push({
      id,
      shot: j,
      seconds: i / p.fps,
      cut,
      ...cameraData(s, t, p, width, height),
    });
    if (i % 24 === 0) console.error("Conditioning frames", i + 1, "/", count);
  }
  let manifest = {
    version: 3,
    name: p.name,
    width,
    height,
    fps: p.fps,
    count,
    coordinates:
      "Meters, Y up, camera looks down local -Z. OpenGL column-major matrices. K row-major, pixel center convention, top-left origin, X right Y down. Apply radial UV sampling after projection. Depth is positive axial meters, zero is unmeasured. Flow is forward dx,dy in pixels, zero at cuts.",
    layers: {
      rgb: "PNG, graded image with FX",
      depth:
        "float32 .npy meters and 16-bit PNG millimeters clipped at 65.535 m",
      ids: "PNG, 0 environment/sky, 1+ object index",
      motion:
        "geometric forward .flo, center shutter, includes object and camera transforms",
      flow: "Farneback optical flow .flo on rendered pixels",
      valid:
        "PNG 255 for geometric destinations inside frame, 0 for cuts or outside. Does not guarantee visibility in the next frame.",
    },
    shots: p.shots.map((s) => ({
      name: s.name,
      prompt: s.prompt,
      items: s.items.map((o, n) => ({
        id: n + 1,
        name: o.name || o.type,
        type: o.type,
      })),
      cine: s.cine || {},
      stop: s.stop,
      marks: s.marks,
    })),
    frames,
  };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  execFileSync(python, [join(root, "flow.py"), dir], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  return {
    files: [join(dir, "manifest.json")],
    directory: dir,
    count,
    width,
    height,
  };
}
