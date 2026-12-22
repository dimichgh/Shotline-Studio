import { passes } from "./passes.js";
import { catalog } from "./dist/catalog.js";
import { report, cameraData } from "./dist/cine.js";
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { validate, demo } from "./dist/model.js";
let [cmd = "help", input, output, width = "1280", sec = "0"] =
  process.argv.slice(2);
if (cmd === "catalog") {
  console.log(JSON.stringify(catalog, null, 2));
  process.exit();
}
if (cmd === "demo") {
  writeFileSync(input || "arrival.json", JSON.stringify(demo, null, 2));
  process.exit();
}
if (
  ![
    "passes",
    "review",
    "stems",
    "validate",
    "inspect",
    "pack",
    "render",
    "frame",
    "marked",
    "depth",
    "cameras",
  ].includes(cmd)
) {
  console.log(
    "node cli.js catalog | review project.json | passes project.json new-directory [width] | demo project.json | validate project.json | inspect project.json | pack project.json pack.json | stems project.json directory | render project.json film.mp4 [width] | frame/marked/depth project.json still.png [width] [seconds] | cameras project.json sheet.png [width] [seconds]",
  );
  process.exit();
}
let project = validate(JSON.parse(readFileSync(input, "utf8")));
if (cmd === "review") {
  console.log(JSON.stringify(report(project), null, 2));
  process.exit();
}
if (cmd === "validate") {
  console.log(JSON.stringify({ valid: true, shots: project.shots.length }));
  process.exit();
}
const server = createServer((req, res) => {
  let path = req.url.split("?")[0].slice(1) || "index.html";
  if (!/^[\w-]+\.(js|html|css)$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  try {
    res.setHeader(
      "Content-Type",
      path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith(".css")
          ? "text/css"
          : "text/html",
    );
    res.end(readFileSync(new URL("./dist/" + path, import.meta.url)));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-webgl", "--ignore-gpu-blocklist"],
  });
  let page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().startsWith("Render "))
      console.error(m.text());
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/?cli");
  await page.waitForFunction(() => !!window.shotline);
  await page.evaluate((q) => window.shotline.replace(q), project);
  if (cmd === "passes") {
    console.log(
      await passes(page, project, output, Number(process.argv[5] || 640)),
    );
  } else if (cmd === "stems") {
    mkdirSync(output, { recursive: true });
    for (let stem of [
      "Mix",
      "Dialogue",
      "Music",
      "Ambience",
      "Foley",
      "Effects",
    ]) {
      let data = await page.evaluate(
        (stem) =>
          new Promise((resolve, reject) => {
            let r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = reject;
            r.readAsDataURL(window.shotline.wave(stem));
          }),
        stem,
      );
      writeFileSync(
        output + "/" + stem + ".wav",
        Buffer.from(data.split(",")[1], "base64"),
      );
    }
  } else {
    let data = await page.evaluate(
      async ({ cmd, width, sec }) => {
        let a = window.shotline;
        if (cmd === "inspect") return a.inspect();
        if (cmd === "pack") return a.pack();
        if (cmd === "depth") return a.depth(+sec, +width);
        if (cmd === "cameras") return a.cameras(+sec, +width);
        if (cmd !== "render") return a.frame(+sec, cmd === "marked", +width);
        let movie = await a.video(+width, (f) => {
          if (Math.round(f * 100) % 10 === 0)
            console.log("Render " + Math.round(f * 100) + "%");
        });
        return await new Promise((resolve) => {
          let r = new FileReader();
          r.onload = () => resolve(r.result);
          r.readAsDataURL(movie);
        });
      },
      { cmd, width, sec },
    );
    if (cmd === "inspect") console.log(JSON.stringify(data, null, 2));
    else
      writeFileSync(
        output,
        cmd === "pack"
          ? JSON.stringify(data)
          : Buffer.from(data.split(",")[1], "base64"),
      );
  }
} finally {
  await browser?.close();
  server.close();
}
