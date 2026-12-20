import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export function voice(text, voice = "", rate = 162) {
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 5000 ||
    !/^[\p{L}0-9 _-]*$/u.test(voice) ||
    !Number.isFinite(rate) ||
    rate < 80 ||
    rate > 350
  )
    throw Error("Enter 1–5000 characters and 80–350 words per minute.");
  let dir = mkdtempSync(join(tmpdir(), "shotline-")),
    file = join(dir, "speech.aiff"),
    opts = { timeout: 30000, maxBuffer: 32000000 };
  try {
    let txt = join(dir, "line.txt");
    writeFileSync(txt, text);
    if (process.platform === "darwin")
      execFileSync(
        "/usr/bin/say",
        [
          "-r",
          String(rate),
          ...(voice ? ["-v", voice] : []),
          "-o",
          file,
          "-f",
          txt,
        ],
        opts,
      );
    else
      execFileSync(
        "espeak-ng",
        [
          "-s",
          String(rate),
          ...(voice ? ["-v", voice] : []),
          "-w",
          file,
          "-f",
          txt,
        ],
        opts,
      );
    let data = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        file,
        "-ac",
        "1",
        "-ar",
        "24000",
        "-f",
        "s16le",
        "pipe:1",
      ],
      opts,
    );
    let wav = Buffer.alloc(44);
    wav.write("RIFF");
    wav.writeUInt32LE(data.length + 36, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(24000, 24);
    wav.writeUInt32LE(48000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(data.length, 40);
    return {
      source:
        "data:audio/wav;base64," +
        Buffer.concat([wav, data]).toString("base64"),
      duration: data.length / 48000,
      text,
      voice,
      rate,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
