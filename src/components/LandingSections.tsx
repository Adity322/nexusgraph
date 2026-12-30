"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";
import Constellation from "./Constellation";
import { sampleNotes as notes, layers, childrenOf, layerColors, searchNotes } from "./sampleNotes";

export function DocumentStage() {
  const [selected, select] = useState(0);
  return (
    <div className="document-stage">
      <div className="stage-header">
        <Icon name="file" size={16} /> notes.md <Icon name="right" size={14} /> 3D concept map
      </div>
      <Constellation inspect={select} selected={selected} documents />
      <div className="stage-readout" aria-live="polite">
        <strong>{selected === 0 ? "Root concept" : "Layer 0" + (layers.indexOf(selected) + 1)}</strong>
        <span>
          {selected === 0 ? "Select a layer to inspect a passage from the notes." : notes[selected].excerpt}
        </span>
      </div>
    </div>
  );
}

function MiniMap({ active = -1 }: { active?: number }) {
  return (
    <div className="layer-view">
      {layers.map((id, i) => (
        <div key={id} style={{ color: layerColors[i] }} hidden={active !== -1 && id !== active}>
          <strong>{notes[id].label}</strong>
          {childrenOf(id).map((child) => (
            <span key={child}>{notes[child].label}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

const steps = [
  ["Upload your document", "Paste lecture notes or choose a PDF, Word document, Markdown or text file."],
  [
    "Extract and organize concepts",
    "NexusGraph groups related terms into a hierarchy and combines duplicate labels.",
  ],
  [
    "Explore your knowledge graph",
    "Trace connections, search for a topic and edit the map as your understanding changes.",
  ],
];

export function HowItWorks() {
  const [stage, setStage] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia("(min-width: 900px)");
    const buttons = list.current!.querySelectorAll("button");
    let observer: IntersectionObserver | undefined;
    const observe = () => {
      observer?.disconnect();
      if (!media.matches) return;
      // Keep a narrow band in the middle of the viewport, even on ultrawide displays.
      const inset = Math.floor(window.innerHeight / 2) - 1;
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.find((entry) => entry.isIntersecting);
          if (visible) setStage(Number((visible.target as HTMLElement).dataset.step));
        },
        { rootMargin: `-${inset}px 0px` },
      );
      for (const button of buttons) observer.observe(button);
    };
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, []);
  return (
    <div className="story-layout">
      <div ref={list} className="story-steps">
        {steps.map(([title, description], i) => (
          <button key={title} data-step={i} aria-pressed={stage === i} onClick={() => setStage(i)}>
            <small>Stage 0{i + 1}</small>
            <strong>{title}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>
      <div className="story-panel dot-paper">
        <div className="stage-header">
          networking-lecture.md <span>{stage + 1} / 3</span>
        </div>
        <div className="story-progress" style={{ width: ((stage + 1) / 3) * 100 + "%" }} />
        <div className="story-example" key={stage} aria-live="polite">
          {stage === 0 ? (
            <div className="lecture-page">
              <strong>Computer Networks</strong>
              <p>
                The <mark>physical layer</mark> transmits bits over copper, fiber or radio.
              </p>
              <p>
                On the <mark>data link layer</mark>, devices organize bits into frames and check for errors.
              </p>
              <p>
                At the <mark>network layer</mark>, routers select paths for packets.
              </p>
            </div>
          ) : stage === 1 ? (
            <div className="extraction-rows">
              {["Copper, fiber or radio", "Organize bits into frames", "Select paths for packets"].map(
                (label, i) => (
                  <div key={label}>
                    <span>{label}</span>
                    <Icon name="right" />
                    <b style={{ color: layerColors[i] }}>{notes[[2, 6, 10][i]].label}</b>
                  </div>
                ),
              )}
            </div>
          ) : (
            <MiniMap />
          )}
        </div>
      </div>
    </div>
  );
}

function Feature({ title, index, children }: { title: string; index: string; children: ReactNode }) {
  return (
    <article className="feature-module">
      <small>{index}</small>
      <h3>{title}</h3>
      <div className="feature-demo">{children}</div>
    </article>
  );
}

const examples = ["prevent sender overflow", "sharing one cable", "choosing a path"];
function SearchExample() {
  const [q, change] = useState(examples[0]);
  const found = searchNotes(q).slice(0, 2);
  return (
    <>
      <label className="find-field">
        <Icon name="search" />
        <input type="search" value={q} onChange={(e) => change(e.target.value)} aria-label="Try a sample query" />
      </label>
      <div className="demo-buttons">
        {examples.map((s) => (
          <button key={s} aria-pressed={q === s} onClick={() => change(s)}>
            {s}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {found.length ? (
          found.map((id) => (
            <p className="feature-result" key={id}>
              <strong>{notes[id].label}</strong> {notes[id].excerpt}
            </p>
          ))
        ) : (
          <p>Try a phrase from the examples.</p>
        )}
      </div>
    </>
  );
}

function EditExample() {
  const [name, rename] = useState("Routing");
  const [color, setColor] = useState(0);
  const [pos, move] = useState({ x: 50, y: 50 });
  return (
    <>
      <div className="edit-options">
        <label className="find-field">
          Label
          <input
            aria-label="Rename example concept"
            value={name}
            onChange={(e) => rename(e.target.value)}
            maxLength={24}
          />
        </label>
        {layerColors.map((c, i) => (
          <button
            key={c}
            style={{ color: c }}
            aria-label={["Blue", "Violet", "Amber"][i]}
            aria-pressed={color === i}
            onClick={() => setColor(i)}
          />
        ))}
      </div>
      <div className="editable dot-paper">
        <button
          style={{ left: pos.x + "%", top: pos.y + "%", color: layerColors[color] }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const el = e.currentTarget;
            if (!el.hasPointerCapture(e.pointerId)) return;
            const box = el.parentElement!.getBoundingClientRect();
            const x = Math.max(el.offsetWidth / 2, Math.min(e.clientX - box.left, box.width - el.offsetWidth / 2));
            const y = Math.max(
              el.offsetHeight / 2,
              Math.min(e.clientY - box.top, box.height - el.offsetHeight / 2),
            );
            move({ x: (100 * x) / box.width, y: (100 * y) / box.height });
          }}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
            e.preventDefault();
            move({
              x: Math.max(30, Math.min(70, pos.x + (e.key === "ArrowLeft" ? -5 : e.key === "ArrowRight" ? 5 : 0))),
              y: Math.max(22, Math.min(78, pos.y + (e.key === "ArrowUp" ? -5 : e.key === "ArrowDown" ? 5 : 0))),
            });
          }}
          aria-label="Move example node with the arrow keys or drag it"
        >
          {name.trim() || "Untitled"}
        </button>
      </div>
    </>
  );
}

const changes = [
  "Created a map of the network layer",
  "Added Routing",
  "Moved Routing below Network Layer",
  "Renamed IPv4 to IP Addressing",
];
export function Features() {
  const [parsed, parse] = useState(true);
  const [merged, merge] = useState(false);
  const [focused, focus] = useState(-1);
  const [step, setStep] = useState(changes.length - 1);
  return (
    <div className="feature-grid">
      <Feature index="01 · Semantic search" title="Find a concept in your own words">
        <SearchExample />
      </Feature>
      <Feature index="02 · Concept extraction" title="See the ideas in a paragraph">
        <div className="demo-buttons">
          <button aria-pressed={!parsed} onClick={() => parse(false)}>
            Raw note
          </button>
          <button aria-pressed={parsed} onClick={() => parse(true)}>
            Extracted
          </button>
        </div>
        <p className="lecture-sample" data-parsed={parsed}>
          A receiver uses <mark>framing</mark> to find message boundaries, <mark>error control</mark> to handle
          damage and <mark>flow control</mark> to manage the sending rate.
        </p>
        {parsed && <strong className="mini-result">Data Link Layer · 3 concepts</strong>}
      </Feature>
      <Feature index="03 · Duplicate merging" title="Give similar terms one name">
        <div className="merge-nodes">
          {merged ? (
            <strong>Routing</strong>
          ) : (
            <>
              <strong>Packet Routing</strong>
              <span>+</span>
              <strong>Routing</strong>
            </>
          )}
        </div>
        <button className="secondary" onClick={() => merge(!merged)}>
          {merged ? "Undo merge" : "Merge terms"}
        </button>
      </Feature>
      <Feature index="04 · Graph editing" title="Drag, rename and recolor a node">
        <EditExample />
      </Feature>
      <Feature index="05 · Branch focus" title="Isolate a single layer">
        <div className="demo-buttons">
          {[-1, ...layers].map((id, i) => (
            <button key={id} aria-pressed={focused === id} onClick={() => focus(id)}>
              {["All", "Physical", "Data link", "Network"][i]}
            </button>
          ))}
        </div>
        <MiniMap active={focused} />
      </Feature>
      <Feature index="06 · History" title="Step back through recent changes">
        <ol className="change-list">
          {changes.map((label, i) => (
            <li key={label} data-future={i > step} aria-current={i === step ? "step" : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <div className="demo-buttons">
          <button disabled={!step} onClick={() => setStep(step - 1)}>
            Undo
          </button>
          <button disabled={step === changes.length - 1} onClick={() => setStep(step + 1)}>
            Replay
          </button>
        </div>
      </Feature>
    </div>
  );
}

const questions = [
  [
    "What document formats can I use?",
    "Upload a PDF with selectable text, a DOCX file, Markdown or plain text. You can also paste notes directly.",
  ],
  [
    "How does NexusGraph generate a map?",
    "It breaks your text into passages, extracts concepts with Google Gemini, combines similar terms and arranges the result in a hierarchy. Check the generated map against your original material.",
  ],
  [
    "Can I edit the result?",
    "Yes. Drag a node to move it. Select it to rename it, change its appearance or remove a branch. You can undo recent edits in History.",
  ],
  [
    "How does search work?",
    "On your maps, semantic search compares the meaning of your query with the concepts in your document. This public example uses a small local list of terms and keywords.",
  ],
  [
    "Who can access my documents?",
    "Your maps are tied to your signed-in account. Document text is sent to Google Gemini for processing. Avoid uploading confidential or sensitive information.",
  ],
  [
    "What are the upload limits?",
    "Each file can be up to 5 MB. NexusGraph processes the first 40,000 characters. Split longer documents into sections if you want each section mapped.",
  ],
];

export function Questions() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="faq-list">
      {questions.map(([q, a], i) => (
        <div className="faq-item" key={q}>
          <h3>
            <button
              id={"faq-btn-" + i}
              aria-expanded={i === open}
              aria-controls={"faq-panel-" + i}
              onClick={() => setOpen(i === open ? null : i)}
            >
              {q}
              <Icon name="plus" />
            </button>
          </h3>
          <div
            className="faq-panel"
            role="region"
            id={"faq-panel-" + i}
            aria-labelledby={"faq-btn-" + i}
            aria-hidden={i !== open}
          >
            <div>
              <p>{a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
