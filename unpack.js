import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const [file, out = "references"] = process.argv.slice(2);
let project = JSON.parse(readFileSync(file, "utf8"));
mkdirSync(out, { recursive: true });
project.shots.forEach((s, i) => {
  let dir = "shot-" + String(i + 1).padStart(3, "0");
  mkdirSync(join(out, dir), { recursive: true });
  function extract(o, key, prefix = "") {
    if (!o[key]) return;
    let [, type, b64] = o[key].match(
      /^data:image\/(jpeg|webp|png);base64,(.*)$/,
    );
    let path = join(dir, prefix + key + "." + type);
    writeFileSync(join(out, path), Buffer.from(b64, "base64"));
    o[key] = path;
  }
  for (let key of ["first", "last", "mask", "depthStart", "depthEnd", "plate"])
    extract(s, key);
  for (const [n, c] of (s.audio || []).entries())
    if (c.source) {
      let [, type, b64] = c.source.match(
        /^data:audio\/([\w.+-]+);base64,(.*)$/,
      );
      let file = join(
        dir,
        "sound-" + n + "." + (type === "mpeg" ? "mp3" : type),
      );
      writeFileSync(join(out, file), Buffer.from(b64, "base64"));
      c.source = file;
    }
  s.references.forEach((r, j) => {
    for (let key of ["clean", "marked", "depth"])
      extract(r, key, "ref-" + j + "-");
  });
});
writeFileSync(join(out, "manifest.json"), JSON.stringify(project, null, 2));
