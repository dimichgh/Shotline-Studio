import { passes } from "./passes.js";
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tracks } from "./dist/performance.js";
let browser,
  page,
  queue = Promise.resolve();
export function renderTask(...args) {
  let task = queue.then(() => run(...args));
  queue = task.catch(() => {});
  return task;
}
export async function close() {
  await browser?.close();
}
async function run(url, project, task, options, out) {
  if (!browser?.isConnected() || !page || page.isClosed()) {
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });
    page = await browser.newPage();
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto(url + "/?cli");
    await page.waitForFunction(() => !!window.shotline);
  }
  let { width = 1280, seconds = 0, marked = false, depth = false } = options;
  if (
    !Number.isInteger(width) ||
    width < 160 ||
    width > 3840 ||
    width % 2 ||
    !Number.isFinite(seconds) ||
    seconds < 0
  )
    throw Error("Use an even width 160–3840 and nonnegative seconds");
  await page.evaluate((q) => window.shotline.replace(q), project);
  if (task === "continuity_check")
    return await page.evaluate(() => window.shotline.inspect());
  let dir = join(out, "take-" + Date.now());
  mkdirSync(dir, { recursive: true });
  if (task === "passes_export")
    return passes(page, project, dir, options.width ?? 640);
  let files = [];
  for (let mode of task === "stems_export" ? ["Mix", ...tracks] : [task]) {
    let value = await page.evaluate(
      async ({ mode, width, seconds, marked, depth }) => {
        let a = window.shotline;
        if (mode === "frame_render")
          return depth
            ? a.depth(seconds, width)
            : a.frame(seconds, marked, width);
        if (mode === "ai_reference_export") return JSON.stringify(a.pack());
        let blob =
          mode === "animatic_export"
            ? await a.video(width, () => {}, marked)
            : a.wave(mode);
        return new Promise((resolve, reject) => {
          let r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
      },
      { mode, width, seconds, marked, depth },
    );
    let path = join(
      dir,
      mode === "ai_reference_export"
        ? "references.json"
        : mode === "frame_render"
          ? "frame.png"
          : mode === "animatic_export"
            ? "animatic.mp4"
            : mode + ".wav",
    );
    writeFileSync(
      path,
      mode === "ai_reference_export"
        ? value
        : Buffer.from(value.split(",")[1], "base64"),
    );
    files.push(path);
  }
  return { files };
}
