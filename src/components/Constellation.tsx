"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sampleNotes } from "./sampleNotes";
import { H, W, labelPosition, makeRenderer, topics } from "./orbitalGraph";
import { graphPosition, makeDocumentRenderer, sourceY } from "./documentGraph";
import Icon from "./Icon";
import "./constellation.css";

type Props = { inspect: (id: number) => void; selected: number; documents?: boolean };

export default function Constellation({ inspect, selected, documents = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState<boolean | null>(null);
  const [still, setStill] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const scene = useRef({
    yaw: 0,
    pitch: 0,
    seconds: 0,
    highlight: 0,
    paused: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
    redraw: () => {},
  });
  const playing = !(paused ?? still);
  const active = hover ?? selected ?? 0;
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setStill(reduce.matches);
    motion();
    if (!ctx) return;
    const state = scene.current;
    const renderer = (documents ? makeDocumentRenderer : makeRenderer)(
      ctx,
      Array.from(el.parentElement!.querySelectorAll<HTMLElement>(".orbit-label")),
    );
    const root = document.documentElement;
    let dark = getComputedStyle(root).colorScheme === "dark";
    let visible = false,
      frame = 0,
      last = 0;
    function draw() {
      renderer(state.yaw, state.pitch, state.seconds, dark, state.highlight);
    }
    function tick(now: number) {
      if (now - last >= 1000 / 30 - 1) {
        if (last) state.seconds += Math.min(now - last, 80) / 1000;
        last = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!visible || document.hidden) return;
      draw();
      if (!state.paused && !state.dragging) frame = requestAnimationFrame(tick);
    }
    state.redraw = sync;
    const resize = new ResizeObserver(() => {
      const scale = Math.min(2, Math.max(0.5, (el.clientWidth * window.devicePixelRatio) / W));
      el.width = Math.round(W * scale);
      el.height = Math.round(H * scale);
      sync();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    function updateTheme() {
      dark = getComputedStyle(root).colorScheme === "dark";
      sync();
    }
    const theme = new MutationObserver(updateTheme);
    system.addEventListener("change", updateTheme);
    resize.observe(el);
    visibility.observe(el);
    theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", motion);
    return () => {
      cancelAnimationFrame(frame);
      state.redraw = () => {};
      visibility.disconnect();
      resize.disconnect();
      theme.disconnect();
      system.removeEventListener("change", updateTheme);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", motion);
    };
  }, [documents]);
  useEffect(() => {
    const state = scene.current;
    state.highlight = active;
    state.paused = !playing;
    state.redraw();
  }, [playing, active]);

  function turn(x: number, y: number) {
    const state = scene.current;
    state.yaw += x;
    state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch - y));
    state.redraw();
  }

  return (
    <div
      className={documents ? "constellation document-scene" : "constellation"}
      role="group"
      aria-label="3D concept map"
    >
      <div className="orbit-stage">
        <canvas
          ref={canvas}
          width={W}
          height={H}
          tabIndex={0}
          aria-label="Rotate the 3D map by dragging or using the arrow keys"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            scene.current.lastX = e.clientX;
            scene.current.lastY = e.clientY;
            scene.current.dragging = true;
            scene.current.redraw();
          }}
          onPointerMove={(e) => {
            if (!scene.current.dragging || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const state = scene.current;
            turn((e.clientX - state.lastX) * 0.011, (e.clientY - state.lastY) * 0.011);
            state.lastX = e.clientX;
            state.lastY = e.clientY;
          }}
          onLostPointerCapture={() => {
            scene.current.dragging = false;
            scene.current.redraw();
          }}
          onKeyDown={(e) => {
            if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
            e.preventDefault();
            turn(
              e.key === "ArrowLeft" ? -0.24 : e.key === "ArrowRight" ? 0.24 : 0,
              e.key === "ArrowUp" ? -0.2 : e.key === "ArrowDown" ? 0.2 : 0,
            );
          }}
        />
        {topics.map(({ id, tone }, i) => {
          const name = sampleNotes[id].label;
          const props = {
            className: "orbit-label",
            style: {
              ...(documents ? graphPosition(i) : labelPosition(i)),
              "--tone": "var(" + tone + ")",
            } as CSSProperties,
            onPointerEnter: () => setHover(id),
            onPointerLeave: () => setHover(null),
            onFocus: () => setHover(id),
            onBlur: () => setHover(null),
          };
          return (
            <button key={id} {...props} type="button" aria-pressed={id === selected} onClick={() => inspect(id)}>
              {name}
            </button>
          );
        })}
        {documents &&
          sourceY.map((y, i) => (
            <button
              key={y}
              className="source-page"
              aria-label={"Inspect source passage " + (i + 1)}
              style={{ top: (y / H) * 100 + "%", "--color": "var(" + topics[i + 1].tone + ")" } as CSSProperties}
              onClick={() => inspect(topics[i + 1].id)}
            >
              <Icon name="file" size={15} /> § 0{i + 1}
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          ))}
      </div>
      <div className="orbit-controls">
        <button
          type="button"
          aria-label={playing ? "Pause rotation" : "Play rotation"}
          onClick={() => setPaused(playing)}
        >
          <svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true" fill="currentColor">
            <path d={playing ? "M4 3h3v12H4zm7 0h3v12h-3z" : "M5 2l11 7-11 7z"} />
          </svg>
        </button>
        <span>Drag to rotate</span>
        <button
          type="button"
          aria-label="Reset view"
          onClick={() => {
            const s = scene.current;
            s.yaw = 0;
            s.pitch = 0;
            s.seconds = 0;
            s.redraw();
          }}
        >
          <svg
            viewBox="0 0 20 20"
            width="16"
            height="16"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3v5h5M3 8a7 7 0 1 1 .6 5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
