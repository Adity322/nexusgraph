// All coordinates are in model space. Positive z is toward the camera.
type Point = { x: number; y: number; z: number };
type ScreenPoint = Point & { scale: number };
const tau = Math.PI * 2;
export const W = 760,
  H = 590;
const cx = W / 2,
  cy = 274,
  radius = 138;
const camera = 1080;

// Each topic sits on its own inclined orbit. Its label follows the projected position.
export const topics = [
  { id: 0, tone: "--ink", angle: 0, tilt: 0, distance: 0 },
  { id: 1, tone: "--blue", angle: -2.52, tilt: 1.14, distance: 266 },
  { id: 5, tone: "--violet", angle: -0.38, tilt: 1.18, distance: 275 },
  { id: 9, tone: "--gold", angle: 1.87, tilt: 1.08, distance: 225 },
];

function orbit(i: number, t: number): Point {
  const { angle, tilt, distance } = topics[i];
  const a = distance * Math.cos(t),
    b = distance * Math.sin(t);
  return {
    x: a * Math.cos(angle) - b * Math.cos(tilt) * Math.sin(angle),
    y: a * Math.sin(angle) + b * Math.cos(tilt) * Math.cos(angle),
    z: b * Math.sin(tilt),
  };
}

function rotation(yaw: number, pitch: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  return ({ x, y, z }: Point): Point => {
    const depth = z * c - x * s;
    return { x: x * c + z * s, y: y * cp - depth * sp, z: y * sp + depth * cp };
  };
}

function project({ x, y, z }: Point): ScreenPoint {
  const scale = camera / (camera - z);
  return { x: cx + x * scale, y: cy + y * scale, z, scale };
}

export function labelPosition(i: number, p = project(orbit(i, 0))) {
  return { left: (p.x / W) * 100 + "%", top: ((p.y + (i === 0 ? 0 : 36 * p.scale)) / H) * 100 + "%" };
}

function makeGeometry() {
  // Deterministic positions keep the graph stable across theme switches.
  let seed = 824;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 620 }, () => ({
    x: random() * W,
    y: random() * H,
    r: 0.25 + random() ** 4 * 1.35,
    alpha: random() * 0.62,
  }));
  const shell = Array.from({ length: 280 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 280;
    const ring = Math.sqrt(1 - y * y);
    const angle = 2.39996 * i + random() * 0.12;
    return {
      x: radius * ring * Math.cos(angle),
      y: radius * y,
      z: radius * ring * Math.sin(angle),
      size: 0.7 + random() ** 6 * 3,
    };
  });
  const edges: [number, number][] = [];
  shell.forEach((p, i) => {
    for (let j = 0; j < i; j++) {
      const q = shell[j];
      if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < 1260) edges.push([i, j]);
    }
  });
  const rings = topics.map((_, i) => Array.from({ length: 129 }, (_, j) => orbit(i, (tau * j) / 128)));
  return { stars, shell, edges, rings };
}

export function makeRenderer(ctx: CanvasRenderingContext2D, labels: HTMLElement[]) {
  const { stars, shell, edges, rings } = makeGeometry();

  function circle(x: number, y: number, r: number, fill: string | CanvasGradient, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  function light(x: number, y: number, r: number, color: string, intensity: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color + "00");
    circle(x, y, r, gradient, intensity);
  }
  function sphere(p: ScreenPoint, r: number, color: string) {
    const { x, y, scale } = p;
    r *= scale;
    light(x, y, 2.9 * r, color, 0.26);
    const glass = ctx.createRadialGradient(x - r * 0.37, y - r * 0.44, 0, x, y, r);
    glass.addColorStop(0, "#fff");
    glass.addColorStop(0.18, color);
    glass.addColorStop(0.6, "#12223b");
    glass.addColorStop(0.76, "#090e21");
    glass.addColorStop(0.94, color);
    glass.addColorStop(1, "#fafaff");
    circle(x, y, r, glass);
    light(x + r * 0.28, y + r * 0.52, r * 0.46, color, 0.86);
    circle(x - r * 0.37, y - r * 0.44, r * 0.12, "#ffffff");
  }
  function globe(spin: (p: Point) => Point, dark: boolean) {
    const ocean = ctx.createRadialGradient(cx - 65, cy - 83, 5, cx, cy, radius + 2);
    ocean.addColorStop(0, "#dfeaff");
    ocean.addColorStop(0.15, "#566c9a");
    ocean.addColorStop(0.42, "#24335c");
    ocean.addColorStop(0.76, "#111527");
    ocean.addColorStop(0.93, "#252a4a");
    ocean.addColorStop(0.98, "#6677bb");
    ocean.addColorStop(1, "#cfddff");
    circle(cx, cy, radius + 2, ocean);
    const points = shell.map((p) => project(spin(p)));
    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    // The near hemisphere carries the bright outlines. Hide the far side inside the sphere.
    for (const [i, j] of edges) {
      const a = points[i],
        b = points[j];
      if (a.z + b.z < 30) continue;
      ctx.globalAlpha = 0.13 + (a.z + b.z) * 0.0006;
      ctx.strokeStyle = a.y > cy + 20 ? "#78a3fe" : "#98beff";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    points.forEach(({ x, y, z }, i) => {
      if (z < 19) return;
      const size = shell[i].size;
      if (size > 2.4) light(x, y, 12, "#b5caff", 0.75);
      circle(x, y, size, "#e3ecff", 0.5 + (0.5 * z) / radius);
    });
    light(cx - 83, cy - 94, 79, "#afc4ff", 0.45);
    light(cx + 57, cy + 105, 97, "#8a65fc", dark ? 0.6 : 0.4);
    ctx.restore();
  }
  return (yaw: number, pitch: number, seconds: number, dark: boolean, highlight: number) => {
    ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const colors = dark
      ? ["#ecffff", "#89b0ff", "#b99aff", "#ffb660"]
      : ["#14213f", "#355bba", "#7849ce", "#d47516"];
    stars.forEach((s) => circle(s.x, s.y, s.r, dark ? "#a9cbef" : "#476689", s.alpha));
    light(cx, cy, 265, dark ? "#5273bb" : "#8b9bcb", 0.22);
    // Bounded camera tilt keeps the selectable labels apart even during a full spin.
    const tilt = rotation(0.29 * Math.sin(yaw), 0.26 * Math.sin(pitch));
    const spin = rotation(yaw + seconds * 0.105, pitch - 0.32);
    const view = (p: Point) => project(tilt(p));
    const paths = rings.map((points) => points.map(view));
    const beads = topics
      .flatMap((_, i) =>
        i === 0
          ? []
          : Array.from({ length: 15 }, (_, j) => {
              const angle = seconds * (i === 2 ? -0.106 : 0.084) + (j * tau) / 15 + i;
              return { p: view(orbit(i, angle)), color: colors[i], size: j % 5 === 0 ? 6 : j % 3 === 0 ? 3 : 1.45 };
            }),
      )
      .sort((a, b) => a.p.z - b.p.z);
    function drawHalf(front: boolean) {
      for (let i = 1; i < paths.length; i++) {
        const line = paths[i];
        const color = colors[i];
        ctx.beginPath();
        for (let j = 1; j < line.length; j++) {
          const a = line[j - 1],
            b = line[j];
          if (a.z + b.z > 0 !== front) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = front ? 1.45 : 1;
        ctx.globalAlpha = highlight === topics[i].id ? 0.95 : front ? 0.69 : 0.36;
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.globalAlpha = 0.055;
        ctx.stroke();
      }
      for (const { p, color, size } of beads) {
        if (p.z > 0 !== front) continue;
        if (size > 4) sphere(p, size, color);
        else circle(p.x, p.y, size * p.scale, color, front ? 0.95 : 0.62);
      }
    }
    drawHalf(false);
    globe(spin, dark);
    drawHalf(true);
    paths.forEach(([p], i) => {
      if (i > 0) {
        const active = topics[i].id === highlight;
        if (active) light(p.x, p.y, 95, colors[i], 0.45);
        sphere(p, active ? 29 : 25, colors[i]);
      }
      Object.assign(labels[i].style, labelPosition(i, p));
    });
  };
}
