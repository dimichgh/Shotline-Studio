import { contacts } from "./actions.js";
import { stridePlan } from "./gait.js";
import { sample, sceneTime } from "./cine.js";
import { total, start } from "./model.js";
import { position } from "./performance.js";
export const rate = 48000;
const cache = new Map(),
  { sin, cos, exp, PI, min, max, abs, sqrt } = Math;
let ctx, source;
const sources = (p) => p.shots.flatMap((s) => s.audio || []);
export function hasAudio(p) {
  return sources(p).some((c) => !c.mute);
}
export async function prepare(p) {
  let files = new Set(
    sources(p)
      .map((c) => c.source)
      .filter(Boolean),
  );
  for (let data of files)
    if (!cache.has(data)) {
      let bytes = Uint8Array.from(atob(data.split(",")[1]), (c) =>
        c.charCodeAt(0),
      );
      let buffer = await new OfflineAudioContext(2, 1, rate).decodeAudioData(
        bytes.buffer,
      );
      let l = buffer.getChannelData(0),
        r = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0),
        env = [];
      for (let j = 0; j < l.length; j += 800) {
        let v = 0;
        for (let n = j; n < min(l.length, j + 800); n++) v += l[n] * l[n];
        env.push(min(1, sqrt(v / 800) * 7));
      }
      cache.set(data, { l, r, env, duration: buffer.duration });
    }
}
export async function measure(data) {
  await prepare({ shots: [{ audio: [{ source: data }] }] });
  return cache.get(data).duration;
}
export function speechLevel(s, idx, sec) {
  let value = 0,
    round = 0;
  for (let c of s.audio || []) {
    if (
      c.track !== "Dialogue" ||
      c.actor !== idx ||
      c.mute ||
      sec < c.start ||
      sec >= c.start + c.duration
    )
      continue;
    let a = cache.get(c.source)?.env || [],
      n = Math.floor((sec - c.start + (c.offset || 0)) * 60);
    let level = ((a[n - 1] || 0) + 2 * (a[n] || 0) + (a[n + 1] || 0)) / 4;
    let line = c.kind === "Voice" ? c.text || "" : "",
      letter =
        line[Math.floor((line.length * n) / Math.max(1, a.length))] || "";
    if (/[bmp]/i.test(letter)) level *= 0.35;
    if (/[ouw]/i.test(letter)) round = max(round, level);
    value = max(value, level);
  }
  return { open: value, round };
}
function spatial(s, c, x) {
  let a = sample(s, min(1, x / s.duration), 1.777, 36),
    cam = a.pos,
    aim = a.aim,
    o = s.items[c.actor];
  let point = o ? position(o, a.st) : c.xyz;
  if (!point) return [1, 0];
  let [dx, dy, dz] = point.map((v, i) => v - cam[i]);
  if (o) dy += 1.6 * o.scale;
  let ax = aim[0] - cam[0],
    az = aim[2] - cam[2],
    d = Math.hypot(dx, dy, dz);
  return [
    1 / (1 + 0.13 * max(0, d - 1)),
    (-az * dx + ax * dz) / max(0.01, Math.hypot(ax, az) * d),
  ];
}
function automation(c, t) {
  let a = { at: 0, gain: c.gain, pan: c.pan };
  for (let b of c.automation || []) {
    if (b.at > t) {
      let u = (t - a.at) / (b.at - a.at);
      return [a.gain + (b.gain - a.gain) * u, a.pan + (b.pan - a.pan) * u];
    }
    a = b;
  }
  return [a.gain, a.pan];
}
export function mix(p, stem = "Mix") {
  let size = Math.round(total(p) * rate),
    left = new Float32Array(size),
    right = new Float32Array(size);
  let voices = [];
  p.shots.forEach((s, i) => {
    for (let c of s.audio || [])
      if (c.track === "Dialogue" && !c.mute) {
        let t = start(p, i) + c.start;
        voices.push([t, t + c.duration]);
      }
  });
  p.shots.forEach((s, i) => {
    for (let c of s.audio || []) {
      if (c.mute || (stem !== "Mix" && stem !== c.track)) continue;
      let sample = cache.get(c.source),
        base = start(p, i) + c.start,
        first = Math.round(base * rate),
        N = min(size - first, Math.round(c.duration * rate)),
        seed = 71,
        slow = 0,
        fast = 0,
        L = 0,
        R = 0;
      const walker = s.items[c.actor];
      const stamps = walker?.action ? contacts(walker.action) : null;
      const plan =
        c.kind === "Footsteps" &&
        !c.interval &&
        ["Actor", "Explorer"].includes(walker?.type)
          ? stamps
            ? {
                steps: stamps.length,
                margin: 0,
                time: (n) => stamps[n - 1] / s.duration,
              }
            : stridePlan(walker)
          : null;
      let landing = 0,
        lastStep = -Infinity;
      if (plan)
        while (
          landing < plan.steps &&
          plan.time(landing + 1 - plan.margin) <
            sceneTime(s, c.start / s.duration)
        )
          landing++;
      for (let n = 0; n < N; n++) {
        let sec = n / rate,
          t = sec + (c.offset || 0),
          w = 2 * PI * t;
        if (n % 240 === 0) {
          let [volume, pan] = automation(c, sec),
            [gain, balance] = spatial(s, c, c.start + sec);
          if (c.track === "Music" || c.track === "Ambience") {
            let duck = 0;
            for (let [a, b] of voices)
              duck = max(
                duck,
                min(
                  1,
                  (base + sec - a + 0.12) / 0.12,
                  (b + 0.32 - base - sec) / 0.32,
                ),
              );
            volume *= 1 - duck * (c.duck ?? 0.6);
          }
          let angle = ((max(-1, min(1, pan + balance)) + 1) * PI) / 4;
          L = cos(angle) * volume * gain;
          R = sin(angle) * volume * gain;
        }
        let fade = min(
            1,
            sec / max(0.0001, c.fadeIn || 0),
            (c.duration - sec) / max(0.0001, c.fadeOut || 0),
          ),
          at = Math.round(t * rate);
        if (sample) {
          if (c.loop) at %= sample.l.length;
          left[first + n] += (sample.l[at] || 0) * fade * L;
          right[first + n] += (sample.r[at] || 0) * fade * R;
          continue;
        }
        seed = (seed * 16807) % 2147483647;
        let noise = seed / 1073741824 - 1;
        slow += 0.015 * (noise - slow);
        fast += 0.17 * (noise - fast);
        let v = 0;
        switch (c.kind) {
          case "Footsteps": {
            let pose = s.items[c.actor]?.pose,
              period = c.interval || Math.PI / (pose === "Run" ? 10 : 6),
              step = (t + period * 0.5) % period;
            if (plan) {
              if (
                landing < plan.steps &&
                sceneTime(s, (c.start + sec) / s.duration) >=
                  plan.time(landing + 1 - plan.margin)
              ) {
                lastStep = sec;
                landing++;
              }
              if (!Number.isFinite(lastStep)) break;
              step = sec - lastStep;
            }
            v =
              (slow * 4 + fast * 0.6 + sin(2 * PI * step * 93) * 0.42) *
              exp(-step * 19);
            break;
          }
          case "Wind":
            v =
              (slow * 1.6 + fast * 0.08) *
              (0.6 + 0.27 * sin(w * 0.21) + 0.12 * cos(w * 0.74));
            break;
          case "Chime":
            v =
              (sin(w * 659) + 0.6 * sin(w * 988) + 0.25 * sin(w * 1318)) *
              0.34 *
              exp(-t * 2.1);
            break;
          case "Splash":
            v =
              (slow * 4 + fast * 0.62 + noise * 0.19) *
              (1 - Math.exp(-t * 47)) *
              Math.exp(-t * 3.3) *
              (1 + 0.16 * sin(w * 13));
            break;
          case "Prop report":
            v =
              noise * 0.78 * exp(-t * 78) +
              (sin(w * 84) * 0.56 + fast * 1.35) * exp(-t * 17) +
              slow * exp(-t * 6);
            break;
          case "Impact":
            v =
              (0.85 * sin(w * (43 + 82 * exp(-t * 9))) +
                3 * slow +
                0.25 * noise) *
              exp(-t * 5);
            break;
          case "Thunder":
            v = (4 * slow + 0.34 * fast + sin(w * 42) * 0.26) * exp(-t * 1.4);
            break;
          case "Whoosh":
            v = (slow * 2 + fast * 0.7) * sin((PI * sec) / c.duration) ** 3;
            break;
          case "Score": {
            let chord = [
                [110, 164.81, 220, 261.63],
                [87.31, 130.81, 174.61, 220],
                [130.81, 196, 261.63, 329.63],
                [98, 146.83, 196, 246.94],
              ][Math.floor(t / 2) % 4],
              beat = t % 0.5;
            v =
              0.12 *
                chord.reduce(
                  (a, f) => a + sin(w * f) + 0.25 * sin(w * (f + 0.21)),
                  0,
                ) *
                min(1, (t % 2) * 5, (2 - (t % 2)) * 5) +
              0.19 * sin(w * chord[Math.floor(t * 2) % 4] * 4) * exp(-beat * 7);
            break;
          }
          default:
            v =
              0.26 * sin(55 * w) +
              0.17 * sin(82.48 * w) +
              0.12 * sin(110.21 * w);
        }
        left[first + n] += v * L * fade;
        right[first + n] += v * R * fade;
      }
    }
  });
  return [left, right];
}
export function stop() {
  if (source) {
    source.stop();
    source = null;
  }
}
export function listen(p, sec) {
  stop();
  if (!hasAudio(p)) return performance.now();
  ctx ??= new AudioContext({ sampleRate: rate });
  ctx.resume();
  let channels = mix(p),
    buffer = ctx.createBuffer(2, channels[0].length, rate);
  channels.forEach((x, i) => buffer.copyToChannel(x, i));
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start(0, sec);
  return performance.now();
}
export function wave(p, stem) {
  let [l, r] = mix(p, stem),
    bytes = new ArrayBuffer(44 + l.length * 4),
    v = new DataView(bytes);
  function txt(i, s) {
    for (let c of s) v.setUint8(i++, c.charCodeAt(0));
  }
  txt(0, "RIFF");
  v.setUint32(4, bytes.byteLength - 8, true);
  txt(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  txt(36, "data");
  v.setUint32(40, l.length * 4, true);
  for (let n = 0; n < l.length; n++) {
    v.setInt16(44 + n * 4, max(-1, min(1, l[n])) * 32767, true);
    v.setInt16(46 + n * 4, max(-1, min(1, r[n])) * 32767, true);
  }
  return new Blob([bytes], { type: "audio/wav" });
}
export async function encodeAudio(p, muxer) {
  let [l, r] = mix(p),
    error;
  let packets = [];
  let enc = new AudioEncoder({
    output: (chunk, meta) => packets.push([chunk, meta]),
    error: (e) => (error = e),
  });
  enc.configure({
    codec: "mp4a.40.2",
    sampleRate: rate,
    numberOfChannels: 2,
    bitrate: 160000,
  });
  for (let at = 0; at < l.length; at += 1024) {
    let frames = min(1024, l.length - at),
      data = new Float32Array(frames * 2);
    data.set(l.subarray(at, at + frames));
    data.set(r.subarray(at, at + frames), frames);
    let a = new AudioData({
      format: "f32-planar",
      sampleRate: rate,
      numberOfFrames: frames,
      numberOfChannels: 2,
      timestamp: Math.round((at * 1e6) / rate),
      data,
    });
    enc.encode(a);
    a.close();
    while (enc.encodeQueueSize > 32 && !error)
      await new Promise((r) => setTimeout(r, 1));
    if (error) throw error;
  }
  await enc.flush();
  enc.close();
  // Apple AAC inserts 2112 lead samples. Keep the 64-sample remainder
  // to avoid losing the first transient. Other encoders can add one frame.
  const expected = Math.ceil(l.length / 1024),
    excess = packets.length - expected;
  const skip = Math.max(0, Math.min(2, excess));
  for (let i = skip; i < Math.min(packets.length, skip + expected); i++) {
    const [chunk, meta] = packets[i];
    muxer.addAudioChunk(
      chunk,
      i === skip ? packets[0][1] : meta,
      Math.round(((i - skip) * 1024 * 1e6) / rate),
    );
  }
}
