export function composite(c, s, t) {
  let { width: w, height: h } = c.canvas;
  for (let fx of s.fx || []) {
    let time = t * s.duration - fx.start;
    if (time < 0 || time >= fx.duration) continue;
    let u = time / fx.duration,
      x = w * fx.x,
      y = h * fx.y,
      a = fx.amount,
      seed = fx.seed || 1234,
      r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      TAU = Math.PI * 2;
    c.save();
    function glow(x, y, size, color, alpha) {
      let g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");
      c.globalAlpha = Math.min(1, Math.max(0, alpha));
      c.fillStyle = g;
      c.fillRect(x - size, y - size, 2 * size, 2 * size);
    }
    switch (fx.kind) {
      case "Shake": {
        let z = w * 0.014 * a;
        c.drawImage(
          c.canvas,
          -z + z * Math.sin(time * 79),
          -z + z * Math.cos(time * 93),
          w + 2 * z,
          h + 2 * z,
        );
        break;
      }
      case "Lightning":
      case "Flash":
        c.globalAlpha = Math.min(
          1,
          a * Math.exp(-u * 6) * (0.8 + 0.2 * Math.cos(time * 48)),
        );
        c.fillStyle = "#e5f1ff";
        c.fillRect(0, 0, w, h);
        if (fx.kind === "Lightning") {
          c.strokeStyle = "white";
          c.lineWidth = w * 0.002;
          c.shadowColor = "#82b9ff";
          c.shadowBlur = w * 0.016;
          c.beginPath();
          c.moveTo(x, 0);
          for (let j = 1; j <= 26; j++)
            c.lineTo(x + (r() - 0.5) * w * 0.07, (j * y) / 26);
          c.stroke();
        }
        break;
      case "Lens flare":
        c.globalCompositeOperation = "screen";
        glow(x, y, w * 0.21, "#ffc783", a * 0.85);
        for (let i = 0; i < 8; i++) {
          let f = r() * 1.6;
          glow(
            x + (w - 2 * x) * f,
            y + (h - 2 * y) * f,
            w * (0.01 + 0.1 * r()),
            i % 2 ? "#8fcaff" : "#ff8851",
            a * 0.27,
          );
        }
        c.scale(1, 0.035);
        glow(x, y / 0.035, w * 0.53, "#90c9ff", a * 0.91);
        break;
      case "Smoke":
        for (let j = 0; j < 65; j++) {
          let phase = (time * 0.22 + r()) % 1;
          glow(
            x + (r() - 0.5) * w * 0.27 * phase + phase * w * 0.09,
            y - phase * h * 0.69,
            w * (0.012 + 0.121 * phase),
            "#888395",
            a * 0.13 * Math.sin(phase * Math.PI),
          );
        }
        break;
      case "Explosion":
        c.globalCompositeOperation = "lighter";
        for (let j = 0; j < 95; j++) {
          let angle = r() * TAU,
            d = w * 0.18 * r() * Math.sqrt(u);
          glow(
            x + Math.cos(angle) * d,
            y + Math.sin(angle) * d - u * h * 0.23,
            w * (0.018 + r() * 0.073),
            j % 2 ? "#ff5816" : "#ffe48a",
            a * (1 - u) ** 3,
          );
        }
        break;
      case "Grain":
        seed = 1 + Math.floor(time * 24);
        c.globalAlpha = 0.16 * a;
        for (let j = 0; j < 10000; j++) {
          c.fillStyle = r() > 0.5 ? "white" : "black";
          c.fillRect(r() * w, r() * h, 1.5, 1.5);
        }
        break;
      default:
        let rain = fx.kind === "Rain",
          fire = fx.kind === "Embers";
        c.globalCompositeOperation = "screen";
        for (let j = 0; j < Math.round(220 * a); j++) {
          let speed = r() + 0.35,
            px = ((r() + time * 0.046 * speed) % 1) * w,
            py =
              ((r() +
                time * speed * (rain ? 1.6 : fire ? -0.21 : 0.15) +
                1000) %
                1) *
              h;
          if (rain) {
            c.strokeStyle = "#c8e1ff80";
            c.lineWidth = w * 0.00075;
            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(px + w * 0.004, py + h * 0.05 * speed);
            c.stroke();
          } else
            glow(
              px + Math.sin(j + time) * w * 0.016,
              py,
              w * (fire ? 0.004 : 0.003) * speed,
              fire ? "#ff9639" : "#fff",
              0.83,
            );
        }
    }
    c.restore();
  }
}
