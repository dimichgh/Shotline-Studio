import { createServer } from "node:http";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { voice } from "./speech.js";
import { validate } from "./dist/model.js";
import { renderTask, close } from "./engine.js";
const root = fileURLToPath(new URL(".", import.meta.url));
export const port = Number(process.env.SHOTLINE_PORT || 8467),
  url = "http://127.0.0.1:" + port;
export const work = resolve(process.env.SHOTLINE_HOME || join(root, "studio"));
export function serve() {
  mkdirSync(work, { recursive: true });
  let file = join(work, "live.json"),
    state = existsSync(file)
      ? JSON.parse(readFileSync(file))
      : {
          revision: 1,
          project: JSON.parse(readFileSync(join(root, "dist/beacon.json"))),
        };
  validate(state.project);
  function persist(next) {
    writeFileSync(file + ".tmp", JSON.stringify(next));
    renameSync(file + ".tmp", file);
    state = next;
  }
  if (!existsSync(file)) persist(state);
  let server = createServer(async (req, res) => {
    let send = (data, code = 200) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (
        req.headers.host !== "127.0.0.1:" + port ||
        (req.headers.origin && req.headers.origin !== url) ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        return send({ error: "Local clients only" }, 403);
      let path = req.url.split("?")[0];
      if (req.method === "GET") {
        if (path === "/api/info")
          return send({
            name: "Shotline",
            revision: state.revision,
            home: work,
          });
        if (path === "/api/live") return send(state);
        let name = path === "/" ? "index.html" : path.slice(1);
        if (
          !/^[\w-]+\.(js|html|css|json)$/.test(name) ||
          !existsSync(join(root, "dist", name))
        )
          return send({ error: "Not found" }, 404);
        let body = readFileSync(join(root, "dist", name));
        res.writeHead(200, {
          "Content-Type": {
            js: "text/javascript",
            json: "application/json",
            html: "text/html",
            css: "text/css",
          }[name.split(".").pop()],
          "Cache-Control": "no-store",
          "X-Frame-Options": "DENY",
        });
        res.end(body);
        return;
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        return send({ error: "JSON POST only" }, 405);
      let chunks = [],
        size = 0;
      for await (let chunk of req) {
        size += chunk.length;
        if (size > 100 * 1024 * 1024) throw Error("Project exceeds 100 MiB");
        chunks.push(chunk);
      }
      let data = JSON.parse(Buffer.concat(chunks));
      if (path === "/api/voice")
        return send(voice(data.text, data.voice, data.rate));
      if (path === "/api/live") {
        if (data.revision !== state.revision)
          return send(
            {
              error:
                "Project changed. Read the latest revision before writing.",
            },
            409,
          );
        persist({
          revision: state.revision + 1,
          project: validate(data.project),
        });
        return send({ revision: state.revision });
      }
      if (
        path === "/api/render" &&
        [
          "frame_render",
          "animatic_export",
          "ai_reference_export",
          "continuity_check",
          "stems_export",
          "passes_export",
        ].includes(data.task)
      ) {
        if (data.revision != null && data.revision !== state.revision)
          return send(
            {
              error:
                "Scene changed. Read the current revision before exporting.",
            },
            409,
          );
        let snapshot = state;
        let output = await renderTask(
          url,
          snapshot.project,
          data.task,
          data,
          join(work, "renders"),
        );
        return send({ revision: snapshot.revision, output });
      }
      send({ error: "Not found" }, 404);
    } catch (e) {
      send({ error: e.message }, 400);
    }
  });
  server.listen(port, "127.0.0.1", () =>
    console.error("Shotline live " + url + "/?live"),
  );
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  let server = serve();
  for (let sig of ["SIGINT", "SIGTERM"])
    process.once(sig, async () => {
      server.close();
      await close();
      process.exit();
    });
}
