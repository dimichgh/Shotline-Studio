import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { validate, demo } from "./dist/model.js";
let [cmd = "help", input, output, width = "1280", sec = "0"] =
  process.argv.slice(2);
if (cmd === "demo") {
  writeFileSync(input || "arrival.json", JSON.stringify(demo, null, 2));
  process.exit();
}
if (
  ![
    "validate",
    "inspect",
    "pack",
    "render",
    "frame",
    "marked",
    "depth",
  ].includes(cmd)
) {
  console.log(
    "node cli.js demo project.json | validate project.json | inspect project.json | pack project.json pack.json | render project.json film.mp4 [width] | frame/marked/depth project.json still.png [width] [seconds]",
  );
  process.exit();
}
let project = validate(JSON.parse(readFileSync(input, "utf8")));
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
  let data = await page.evaluate(
    async ({ cmd, width, sec }) => {
      let a = window.shotline;
      if (cmd === "inspect") return a.inspect();
      if (cmd === "pack") return a.pack();
      if (cmd === "depth") return a.depth(+sec, +width);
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
} finally {
  await browser?.close();
  server.close();
}
