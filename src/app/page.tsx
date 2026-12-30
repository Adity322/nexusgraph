import type { Metadata } from "next";
import LandingNav, { StartMapping } from "@/components/LandingNav";
import InteractiveMap from "@/components/InteractiveMap";
import { DocumentStage, HowItWorks, Features, Questions } from "@/components/LandingSections";
import Logo from "@/components/Logo";
import Icon from "@/components/Icon";
import "./home.css";

export const metadata: Metadata = {
  title: "NexusGraph — Turn scattered notes into connected knowledge",
  description:
    "Build editable concept maps from PDFs, documents and notes. Explore a Computer Networks example before you sign in.",
};

export default function Landing() {
  return (
    <div id="top" className="landing">
      <LandingNav />
      <main>
        <section className="hero">
          <div className="page-width hero-grid">
            <div className="hero-copy">
              <span className="eyebrow">AI knowledge mapping</span>
              <h1>
                Turn scattered notes into <em className="accent-type">connected knowledge.</em>
              </h1>
              <p>
                Upload a document or paste your notes. NexusGraph finds the key concepts, groups related ideas and
                builds a map you can search and edit.
              </p>
              <div className="hero-actions">
                <StartMapping />
                <a className="secondary" href="#demo">
                  Explore live demo
                </a>
              </div>
              <dl className="hero-spec">
                <div>
                  <dt>Formats</dt>
                  <dd>PDF, DOCX, TXT, MD</dd>
                </div>
                <div>
                  <dt>Structure</dt>
                  <dd>Topics and branches</dd>
                </div>
                <div>
                  <dt>Controls</dt>
                  <dd>Drag, edit, undo</dd>
                </div>
              </dl>
            </div>
            <DocumentStage />
          </div>
        </section>
        <section className="home-section" id="demo">
          <div className="page-width">
            <span className="eyebrow">Interactive sample</span>
            <h2>
              Explore a map <em className="accent-type">without signing in.</em>
            </h2>
            <p className="section-lead">
              Search the example notes, follow a branch or test your recall. Source and Recall use prepared material
              in this demo.
            </p>
            <InteractiveMap />
          </div>
        </section>
        <section className="home-section" id="how-it-works">
          <div className="page-width">
            <span className="eyebrow">How it works</span>
            <h2>
              One document. <em className="accent-type">Three steps.</em>
            </h2>
            <HowItWorks />
          </div>
        </section>
        <section className="home-section" id="features">
          <div className="page-width">
            <span className="eyebrow">Features</span>
            <h2>
              From reading notes to <em className="accent-type">working with ideas.</em>
            </h2>
            <p className="section-lead">
              Try these examples with a few lines from a networking lecture. Changes stay in this page.
            </p>
            <Features />
          </div>
        </section>
        <section className="home-section" id="faq">
          <div className="page-width home-faq">
            <div>
              <span className="eyebrow">FAQ</span>
              <h2>
                Before you <em className="accent-type">upload.</em>
              </h2>
              <dl className="faq-spec">
                {[
                  ["File formats", "PDF, DOCX, TXT, MD"],
                  ["File size", "Up to 5 MB"],
                  ["Text limit", "First 40,000 characters"],
                  ["AI model", "Google Gemini"],
                ].map(([a, b]) => (
                  <div key={a}>
                    <dt>{a}</dt>
                    <dd>{b}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <Questions />
          </div>
        </section>
        <section className="closing-cta dot-paper">
          <div className="page-width">
            <h2>
              See how your ideas <em className="accent-type">actually connect.</em>
            </h2>
            <div className="hero-actions">
              <StartMapping />
              <a href="#demo" className="secondary">
                Try the demo
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="page-width home-footer">
        <Logo />
        <a href="#how-it-works">How it works</a>
        <a href="#features">Features</a>
        <a href="#demo">Demo</a>
        <a href="#faq">FAQ</a>
        <a className="inline-flex items-center gap-1" href="https://github.com/Adity322/nexusgraph">
          GitHub <Icon name="upRight" size={15} />
        </a>
      </footer>
    </div>
  );
}
