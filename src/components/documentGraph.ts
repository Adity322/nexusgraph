import { W, H, topics } from "./orbitalGraph";

// The source fragments stay at the left. Each cluster has an independently
// projected center and a cloud of links on a rotating, three-dimensional shell.
const centers = [
  [310, 276, 0],
  [557, 102, 74],
  [579, 274, -95],
  [543, 453, 32],
];
export const sourceY = [124, 286, 448];

export function graphPosition(i: number, x = centers[i][0], y = centers[i][1]) {
  return { left: (100 * x) / W + "%", top: (100 * (y + (i === 0 ? 85 : 55))) / H + "%" };
}

export function makeDocumentRenderer(ctx: CanvasRenderingContext2D, labels: HTMLElement[]) {
  let seed = 108;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clouds = centers.map((_, i) => {
    const particles = Array.from({ length: i ? 72 : 116 }, () => {
      const t = random() * Math.PI * 2,
        z = random() * 2 - 1,
        r = Math.sqrt(1 - z * z);
      const d = 0.32 + random() * 0.92;
      return { x: Math.cos(t) * r * d, y: Math.sin(t) * r * d, z: z * d, size: 0.65 + random() ** 4 * 3 };
    });
    const lines: [number, number][] = [];
    particles.forEach((p, j) => {
      for (let k = 0; k < j; k++) {
        const q = particles[k];
        if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2 < (i ? 0.31 : 0.245)) lines.push([j, k]);
      }
    });
    return { particles, lines };
  });
  function dot(x: number, y: number, r: number, fill: string | CanvasGradient, alpha: number) {
    ctx.fillStyle = fill;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function glow(x: number, y: number, r: number, color: string, alpha: number) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    dot(x, y, r, g, alpha);
  }
  return (yaw: number, pitch: number, seconds: number, dark: boolean, highlight: number) => {
    ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const palette = dark
      ? ["#d6dfff", "#80adff", "#b99aff", "#ffb869"]
      : ["#253150", "#2b66cf", "#7951c9", "#cb681e"];
    const turn = 0.24 * Math.sin(yaw + seconds * 0.25),
      tip = 0.19 * Math.sin(pitch + seconds * 0.19);
    const hubs = centers.map(([x, y, z]) => ({ x: x + z * turn, y: y + z * tip }));
    const root = hubs[0];

    // A strand from each marked passage passes through the main concept.
    for (let i = 1; i < hubs.length; i++) {
      const dest = hubs[i];
      const color = palette[i];
      const lit = !highlight || highlight === topics[i].id;
      for (let j = -6; j <= 6; j++) {
        const a = sourceY[i - 1],
          b = j * 4;
        const c1 = dest.x * 0.68 + root.x * 0.32,
          bend = root.y + (i - 2) * 15 + b;
        ctx.beginPath();
        ctx.moveTo(106, a);
        ctx.bezierCurveTo(195, a + b, root.x - 95, root.y + b, root.x, root.y);
        ctx.bezierCurveTo(c1, bend, dest.x - 105, dest.y + b, dest.x, dest.y);
        ctx.lineWidth = j === 0 ? 2 : 0.8;
        ctx.strokeStyle = color;
        ctx.globalAlpha = (j === 0 ? 0.92 : 0.18) * (lit ? 1 : 0.32);
        ctx.stroke();
        if (j % 2) continue;
        const time = seconds * 0.22 + (j + 6) / 7 + i * 0.34;
        const t = time % 1,
          u = 1 - t;
        const cubic = (p: number, q: number, r: number, s: number) =>
          u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s;
        const first = Math.floor(time) % 2 === 0;
        const x = first ? cubic(106, 195, root.x - 95, root.x) : cubic(root.x, c1, dest.x - 105, dest.x);
        const y = first ? cubic(a, a + b, root.y + b, root.y) : cubic(root.y, bend, dest.y + b, dest.y);
        dot(x, y, 2.3, color, lit ? 0.9 : 0.25);
      }
    }

    clouds.forEach(({ particles, lines }, i) => {
      const { x, y } = hubs[i],
        color = palette[i];
      const angle = yaw + seconds * (i % 2 ? -0.23 : 0.21),
        tilt = pitch + 0.35;
      const c = Math.cos(angle),
        s = Math.sin(angle),
        st = Math.sin(tilt),
        ct = Math.cos(tilt);
      const radius = i ? 64 : 88;
      const intensity = highlight && i && highlight !== topics[i].id ? 0.45 : 1;
      const points = particles.map((p) => {
        const z = -p.x * s + p.z * c,
          depth = p.y * st + z * ct,
          scale = 1 / (1 - depth * 0.22);
        return {
          x: x + radius * (p.x * c + p.z * s) * scale,
          y: y + radius * (p.y * ct - z * st) * scale,
          r: p.size * scale,
          depth,
        };
      });
      glow(x, y, radius * 1.65, color, (dark ? 0.21 : 0.12) * intensity);
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      for (const [a, b] of lines) {
        const p = points[a],
          q = points[b];
        ctx.globalAlpha = Math.max(0.07, 0.3 + (p.depth + q.depth) * 0.095) * intensity;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
      for (const p of points) {
        if (p.r > 2.5) glow(p.x, p.y, 12, color, 0.32 * intensity);
        dot(p.x, p.y, p.r, color, (0.7 + 0.23 * p.depth) * intensity);
      }
      glow(x, y, 38, color, 0.65);
      dot(x, y, i ? 9 : 14, color, 1);
      dot(x - 1, y - 1, i ? 4 : 6, "#ffffff", 0.95);
      Object.assign(labels[i].style, graphPosition(i, x, y));
    });
  };
}
