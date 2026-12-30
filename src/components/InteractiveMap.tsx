"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import {
  sampleNotes as notes,
  childrenOf as children,
  layerOf as branch,
  layers as branches,
  searchNotes,
} from "./sampleNotes";
import "./sample.css";

const ids = notes.map((_, i) => i);
// Connect the actual button bounds, including wrapped labels and narrow layouts.
function SampleTree({
  selected,
  focused,
  choose,
}: {
  selected: number;
  focused: boolean;
  choose: (id: number) => void;
}) {
  const graph = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = graph.current!;
    const redraw = () => {
      const ref = el.getBoundingClientRect();
      el.querySelector("svg")!.setAttribute("viewBox", `0 0 ${ref.width} ${ref.height}`);
      const narrow = el.closest("section#sample")!.clientWidth <= 550;
      const boxes = Array.from(el.querySelectorAll("button")).map((b) => b.getBoundingClientRect());
      el.querySelectorAll<SVGPathElement>("path[data-to]").forEach((path) => {
        const i = Number(path.dataset.to);
        const a = boxes[notes[i].parent],
          b = boxes[i];
        if (!b.width) {
          path.removeAttribute("d");
          return;
        }
        const x1 = a.right - ref.left,
          y1 = a.top + a.height / 2 - ref.top;
        const x2 = b.left - ref.left,
          y2 = b.top + b.height / 2 - ref.top;
        const mid = (x1 + x2) / 2;
        const x = a.left - ref.left + 9;
        path.setAttribute(
          "d",
          narrow && notes[i].parent === 0
            ? `M ${x} ${a.bottom - ref.top} V ${y2 - 8} Q ${x} ${y2} ${x + 8} ${y2} H ${x2}`
            : `M ${x1} ${y1} C ${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`,
        );
      });
    };
    const observer = new ResizeObserver(redraw);
    observer.observe(el);
    el.querySelectorAll("button").forEach((button) => observer.observe(button));
    redraw();
    return () => observer.disconnect();
  }, [focused, selected]);

  function node(i: number) {
    const type = i === 0 ? "nx-root" : notes[i].parent === 0 ? "nx-branch" : "nx-leaf";
    return (
      <button
        type="button"
        key={i}
        className={type + (i === notes[selected].parent ? " trail" : "")}
        aria-pressed={i === selected}
        onClick={() => choose(i)}
      >
        {notes[i].label}
      </button>
    );
  }

  const lit = (i: number) => i === selected || i === notes[selected].parent;
  return (
    <div ref={graph} className="nx-graph">
      <svg className="nx-wires" aria-hidden="true">
        {ids
          .slice(1)
          .sort((a, b) => Number(lit(a)) - Number(lit(b)))
          .map((i) => (
            <path key={i} className={lit(i) ? "on" : ""} data-to={i} data-group={branch(i)} />
          ))}
      </svg>
      {node(0)}
      {branches.map((i) => (
        <div key={i} className="nx-group" data-group={i} hidden={focused && branch(selected) !== i}>
          {node(i)}
          {children(i).map(node)}
        </div>
      ))}
    </div>
  );
}

export default function InteractiveMap() {
  const [zoom, setZoom] = useState(100);
  const frame = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(8);
  const [focused, setFocused] = useState(false);
  const [recall, setRecall] = useState(false);
  const [answer, setAnswer] = useState(false);
  const [query, setQuery] = useState("");
  const note = notes[selected];
  const scope = focused ? ids.filter((i) => branch(i) === branch(selected)) : ids;
  const current = scope.indexOf(selected);
  const path: string[] = [];
  for (let i = selected; i >= 0; i = notes[i].parent) path.unshift(notes[i].label);
  const term = query.trim().toLowerCase();
  const matches = term ? searchNotes(term).slice(0, 5) : [];
  function reset() {
    choose(8);
    setZoom(100);
    setFocused(false);
    setRecall(false);
    frame.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    if (zoom > 100) {
      const el = frame.current!;
      const node = el.querySelector('button[aria-pressed="true"]');
      if (node) {
        const b = node.getBoundingClientRect(),
          a = el.getBoundingClientRect();
        el.scrollBy(b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2);
      }
    }
  }, [selected, focused, zoom]);

  function choose(i: number) {
    if (branch(i) !== branch(selected)) setFocused(false);
    setQuery("");
    setSelected(i);
    setAnswer(false);
  }
  function step(delta: number) {
    choose(scope[(current + delta + scope.length) % scope.length]);
  }

  return (
    <section id="sample" aria-label="Interactive sample map">
      <div className="nx-top">
        <span className="nx-brand">
          <Icon name="branch" />
          Sample map
        </span>
        <span className="nx-slash" aria-hidden="true">
          /
        </span>
        <strong className="nx-doc">Computer Networks</strong>
        <div
          className="nx-find"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setQuery("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
          }}
        >
          <label>
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search sample concepts and notes"
              placeholder="Try CRC, routing or subnet"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length) choose(matches[0]);
              }}
            />
          </label>
          {term && (
            <div className="nx-results">
              {matches.length === 0 && <span>No matching concept</span>}
              {matches.map((i) => (
                <button key={i} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>
                  {notes[i].label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="nx-zoom" role="group" aria-label="Sample map view">
          <button aria-label="Zoom out" disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)}>
            −
          </button>
          <span>{zoom}%</span>
          <button aria-label="Zoom in" disabled={zoom >= 175} onClick={() => setZoom(zoom + 25)}>
            +
          </button>
          <button onClick={reset} aria-label="Reset sample map">
            Reset
          </button>
        </div>
      </div>
      <div className="nx-desk">
        <div className={"nx-paper" + (focused ? " nx-single" : "")}>
          <div className="nx-bar">
            <div className="nx-layers" role="group" aria-label="Filter layers">
              {[0, ...branches].map((id, i) => (
                <button
                  key={id}
                  aria-pressed={id === 0 ? !focused : focused && branch(selected) === id}
                  onClick={() => {
                    if (id) choose(id);
                    setFocused(id !== 0);
                  }}
                >
                  {["All", "Physical", "Data link", "Network"][i]}
                </button>
              ))}
            </div>
            <button
              className="nx-focus"
              disabled={!selected}
              onClick={() => setFocused(!focused)}
              aria-pressed={focused}
            >
              <Icon name="focus" />
              {focused ? "Show all" : "Focus branch"}
            </button>
          </div>
          <div className="nx-scroll" ref={frame}>
            <div
              className="nx-scaled"
              style={{ transform: "scale(" + zoom / 100 + ")", transformOrigin: zoom < 100 ? "center" : undefined }}
            >
              <SampleTree selected={selected} focused={focused} choose={choose} />
            </div>
          </div>
          <div className="nx-crumb">
            <Icon name="branch" />
            {path.join(" / ")}
          </div>
        </div>
        <aside className="nx-reader" aria-label="Sample study notes">
          <div className="nx-tabs">
            <button aria-pressed={!recall} onClick={() => setRecall(false)}>
              <Icon name="book" />
              Source
            </button>
            <button
              aria-pressed={recall}
              onClick={() => {
                setRecall(true);
                setAnswer(false);
              }}
            >
              <Icon name="sheets" />
              Recall
            </button>
          </div>
          <div className="nx-read" aria-live="polite">
            <h2>{note.label}</h2>
            <div className="nx-file">
              <Icon name="file" />
              networking-lecture.md<span className="nx-pg">§{note.page}</span>
            </div>
            {recall ? (
              <>
                <p className="nx-question">{note.question}</p>
                {answer && <p className="nx-answer">{note.answer}</p>}
                <button className="nx-reveal" onClick={() => (answer ? step(1) : setAnswer(true))}>
                  {answer ? "Next question" : "Reveal answer"}
                </button>
              </>
            ) : (
              <>
                <blockquote>
                  <mark>{note.excerpt}</mark>
                  {note.after}
                </blockquote>
                <div className="nx-jump">
                  <span>Related concept</span>
                  <button onClick={() => choose(note.related)}>
                    {notes[note.related].label}
                    <Icon name="upRight" />
                  </button>
                </div>
              </>
            )}
          </div>
          <div className="nx-step">
            <button onClick={() => step(-1)} aria-label="Previous concept">
              <Icon name="left" />
            </button>
            <span>
              {current + 1} of {scope.length}
              {focused && " in branch"}
            </span>
            <button onClick={() => step(1)} aria-label="Next concept">
              <Icon name="right" />
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
