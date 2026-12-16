# NexusGraph

**AI-powered semantic knowledge graph engine.** Paste notes or upload a document and NexusGraph turns it into a structured, explorable concept map. An LLM extracts the concepts, vector embeddings merge duplicates, and every extraction gets its own named canvas that you can edit, search and undo changes on.

> **Status:** Feature-complete for the v1 scope of the PRD, except for the measured performance and accuracy targets (see [PRD status](#prd-status)). Built as a personal / portfolio project.

---

## Features

**Ingestion**
- Paste text, or upload `.txt`, `.md`, `.pdf` or `.docx` files (up to 10 MB; the first 40,000 characters are used)
- Semantic chunking: long text is split where the meaning changes, not at fixed lengths
- Background processing with a queue: 3 retries with exponential backoff, so temporary LLM errors (429/503) recover on their own

**Extraction and deduplication**
- The LLM returns a hierarchical concept tree as JSON, validated with Zod. Malformed output is logged and skipped without crashing the job
- Every concept is embedded (768 dimensions) and compared against existing concepts with pgvector cosine search (HNSW index)
- Above the merge threshold the concept is merged into the existing node and its mention count goes up; otherwise a new node is created under its parent

**Canvas**
- One canvas per extraction, listed on a dashboard, with live progress while the worker runs
- Interactive map (React Flow): drag nodes, rename them, set a color and an icon, delete a concept and its sub-concepts
- Incremental layout: new concepts are placed next to their parent and nodes already on screen never move. "Reset layout" is the one action that re-arranges everything
- Semantic search: type a phrase and the map highlights the closest concepts, their path to the root and their direct sub-concepts
- History and undo: a History panel lists renames, style changes, deletes and merges. Undo (button, panel, or Ctrl/Cmd+Z) reverts the most recent change first. Deletes are soft, so a deleted branch comes back exactly where it was. Undoing a merge splits the concept back out
- Completion feedback: banner, auto-fit of the map, tab title, and an optional desktop notification when extraction finishes

**Accounts and security**
- Email + password sign-up with a 6-digit email verification code, plus password reset by code
- Every API route checks the session; each user only ever sees their own canvases
- Rate limits on code requests (in production), 10-minute code expiry, 5 attempts per code

## How it works

```
Browser ──POST /api/sources (or /upload)──► Source saved (Postgres) ──► job queued (BullMQ / Redis)
                                                                              │
                                                                              ▼
                                                                           Worker
   semantic chunking (embed units, cut where similarity drops)
        ─► Gemini extracts a concept tree per chunk (JSON, Zod-validated)
        ─► embed each concept (gemini-embedding-001, 768 dimensions)
        ─► pgvector: nearest existing node in this canvas
        ─► similarity >= threshold ? merge into it (+1 mention)
                                   : create a new node under its parent
        ─► store positions for new nodes only (incremental layout)

Browser polls the canvas endpoint while the status is PENDING / PROCESSING and draws nodes as they appear.
```

Every structural change (create, merge, rename, style, delete) is written to the `GraphEvent` table. That log powers the History panel and undo.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend and API | Next.js (App Router, TypeScript), Tailwind CSS |
| Canvas | React Flow (`@xyflow/react`) |
| Database | PostgreSQL (Neon) with `pgvector`, HNSW index, cosine distance |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| Queue | BullMQ + Redis |
| LLM and embeddings | Google Gemini API: a Flash model for extraction (optional fallback model), `gemini-embedding-001` truncated to 768 dimensions |
| Auth | Better Auth (email + password, email OTP plugin) |
| Email | Nodemailer over SMTP (Gmail app password works for development) |
| File parsing | `unpdf` (PDF), `mammoth` (DOCX) |
| Validation | Zod |

## Design decisions

- **React Flow instead of tldraw.** The PRD names tldraw, but its whiteboard interface (toolbars, panels) did not fit the product look I wanted. React Flow lets every node, edge and panel be styled from scratch.
- **One canvas per extraction, so merging happens inside a canvas.** Each note gets its own named map. Concepts that repeat across chunks of the same note are merged; notes in different canvases are not merged with each other.
- **Merge threshold 0.95, not the PRD's 0.85.** See [Deduplication](#deduplication-how-the-threshold-was-chosen).
- **Soft deletes.** Deleting a node stamps `deletedAt` instead of removing rows, so undo is exact and cheap.
- **Gemini free tier.** The whole project runs at no cost. All LLM calls live in `src/lib/llm.ts`, so swapping providers means changing one file.

## Data model

- **User, Session, Account, Verification**: Better Auth tables
- **Source** (a canvas): `id, title, rawText, type, status (PENDING | PROCESSING | DONE | FAILED), userId, createdAt`
- **Node**: `id, label, embedding vector(768), parentId (self-relation), sourceId, mentions, x, y, color, icon, deletedAt, createdAt, updatedAt`
- **Citation**: `id, nodeId, sourceId`, unique per `(nodeId, sourceId)`
- **GraphEvent**: `id, type, payload (JSON), sourceId, undoneAt, createdAt`

Edges are stored implicitly as `parentId` (adjacency list). An explicit edge table is reserved for future non-tree relationships.

## Getting started

### Prerequisites

- Node.js 20.19+, 22.12+ or 24+ (required by Prisma 7)
- Docker (for Redis)
- A [Neon](https://neon.com) project (free tier works; pgvector is supported)
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) (no billing required)
- An SMTP account for verification emails (for development, a Gmail address with 2-Step Verification and an app password)

### 1. Install

```bash
npm install
```

Keep `prisma` and `@prisma/client` on the **same major version (7)**. Prisma 8 uses a different migration workflow.

### 2. Configure environment

Create a `.env` file in the project root (Prisma's CLI reads `.env`, not `.env.local`). Never commit it.

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string (host contains `-pooler`), used at runtime |
| `DIRECT_URL` | Neon **direct** connection string (no `-pooler`), used by Prisma migrations |
| `REDIS_URL` | e.g. `redis://localhost:6380` |
| `GEMINI_API_KEY` | From Google AI Studio |
| `GEMINI_MODEL` | An explicit model code your key can use. Check availability with the models list in AI Studio |
| `GEMINI_FALLBACK_MODEL` | Optional. A second model tried when the first is overloaded (503) or rate limited (429) |
| `EMBED_DIM` | `768`. Must match the `vector(768)` column |
| `MERGE_THRESHOLD` | Cosine similarity needed to merge two concepts (default `0.95`) |
| `BETTER_AUTH_SECRET` | Random secret, for example `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The public address of the app, e.g. `http://localhost:3000` |
| `SMTP_HOST`, `SMTP_PORT` | e.g. `smtp.gmail.com` and `465` |
| `SMTP_USER`, `SMTP_PASS` | The sending account. For Gmail, `SMTP_PASS` is a 16-character app password |
| `MAIL_FROM` | e.g. `"NexusGraph <you@gmail.com>"`. With Gmail the address must match `SMTP_USER` |

### 3. Start Redis

```bash
docker compose up -d
```

### 4. Apply migrations

```bash
npx prisma migrate deploy
npx prisma generate
```

> The init migration enables the vector extension (`CREATE EXTENSION IF NOT EXISTS vector;`) and creates the HNSW index. Prisma cannot represent pgvector indexes in `schema.prisma`, so a later `migrate dev` may generate `DROP INDEX "node_embedding_hnsw"`. Use `migrate dev --create-only`, delete that line from the new SQL file, then run `migrate deploy`.

### 5. Run

Development, in two terminals:

```bash
npm run dev      # Next.js app and API
npm run worker   # BullMQ worker
```

Production-style, with one command that runs the web server and the worker together:

```bash
npm run build    # prisma generate + next build
npm start        # scripts/start.mjs: web server + worker
```

## Using the app

| Page | What it does |
| --- | --- |
| `/` | Landing page |
| `/login` | Sign up, sign in, verify email with a code, reset password |
| `/dashboard` | List of your canvases; create one by pasting text or uploading a file |
| `/canvas/[id]` | The map: pan, zoom, search, edit, history, undo |

## API

All routes except `/api/auth/*` require a signed-in session and only return the caller's own data.

| Method and path | Purpose |
| --- | --- |
| `POST /api/sources` | Create a canvas from pasted text (`{ title, text }`). Returns `202` and queues the job |
| `POST /api/sources/upload` | Create a canvas from a `.txt`, `.md`, `.pdf` or `.docx` file (multipart form) |
| `GET /api/sources/:id` | Processing status: `PENDING`, `PROCESSING`, `DONE` or `FAILED` |
| `GET /api/canvases` | List canvases with concept counts |
| `GET /api/canvases/:id` | One canvas with its nodes |
| `DELETE /api/canvases/:id` | Delete a canvas |
| `GET /api/canvases/:id/search?q=...` | Semantic search: closest concepts plus the subgraph to highlight |
| `DELETE /api/canvases/:id/layout` | Reset layout: re-arrange the whole tree and store it |
| `GET /api/canvases/:id/history` | History events and the next undoable change |
| `POST /api/canvases/:id/history/undo` | Undo the most recent change |
| `PATCH /api/nodes/:id` | Rename, color, icon, position |
| `DELETE /api/nodes/:id` | Soft-delete a concept and its sub-concepts |
| `/api/auth/*` | Better Auth endpoints (sign up, sign in, email codes, password reset) |

## Deduplication: how the threshold was chosen

Concepts are merged when the cosine similarity between their embeddings is at or above `MERGE_THRESHOLD`.

In early testing, the PRD's suggested 0.85 collapsed related-but-distinct concepts into each other: different concepts in the same domain scored 0.85 to 0.91. Raising it to **0.95**, together with a stricter extraction prompt (short noun-phrase labels, Title Case, standard names, no filler such as "Overview"), gave clean trees:

- Highest similarity between two *different* concepts in the test notes: about 0.93
- Similarity of genuine duplicates after label normalization: 1.00

The worker logs `[match] "<new label>" ~ "<nearest label>" sim=<score>` for every concept, which makes it easy to re-tune the threshold on your own data. These figures come from a small set of test notes, not a formal evaluation.

## Semantic chunking

Text up to 2,500 characters stays a single chunk. Longer text is split into units of about 250 characters (never spanning a blank line), the units are embedded in batches, and a chunk ends where similarity between neighbouring units drops (lowest 20%). Chunks stay between 700 and 2,500 characters. If embedding fails, the worker falls back to plain paragraph chunking.

## Testing

```bash
npm test
```

Runs the unit tests for chunking and layout. The history and placement integration tests need a throwaway Postgres with pgvector and all migrations applied, so they are skipped unless you opt in:

```bash
NG_TEST_DB=1 DATABASE_URL=postgresql://... npx tsx --test scripts/history.db.test.ts
```

## Project structure

```
prisma/
  schema.prisma
  migrations/                  # init migration adds the vector extension and HNSW index
prisma.config.ts               # Prisma 7 CLI config (uses DIRECT_URL)
scripts/
  start.mjs                    # runs the web server and the worker together
  *.test.ts                    # chunking, layout, history tests
src/
  app/
    page.tsx                   # landing page
    login/                     # sign up, sign in, verification code, password reset
    dashboard/                 # canvas list and "new canvas" form
    canvas/[id]/               # the map
    api/                       # routes listed above
  components/                  # UI building blocks
  lib/
    auth.ts, auth-client.ts    # Better Auth config
    session.ts                 # getUserId() for route handlers
    mail.ts                    # SMTP sender
    db.ts                      # Prisma client (pg driver adapter)
    llm.ts                     # Gemini extraction and embeddings
    chunk.ts                   # semantic chunking
    layout.ts, placement.ts    # tidy layout and incremental placement
    history.ts                 # audit log, undo, soft delete
    queue.ts                   # BullMQ queue
    limits.ts                  # size limits
  worker/index.ts              # chunk, extract, embed, merge or create
docker-compose.yml             # Redis
```

## PRD status

| Area | Status |
| --- | --- |
| Ingestion (FR-1 to FR-3), extraction (FR-4 to FR-6) | Done |
| Deduplication and persistence (FR-7 to FR-12) | Done, with the differences listed under Design decisions |
| Canvas and editing (FR-13 to FR-15) | Done, using React Flow instead of tldraw |
| Semantic search (FR-16) | Done |
| Retries, queue-based workers, user-scoped access | Done |
| Latency (p95 under 8 s), 2,000-node smoothness, merge accuracy and extraction accuracy targets | **Not yet measured** |
| Real-time collaboration (Phase 5) | Not built (stretch goal) |

## Known limitations

- Embeddings use only the concept label. Vague labels can cause false merges, and merging partly relies on the LLM naming concepts consistently. Embedding the label together with its parent's label is a possible improvement.
- Merging is per canvas: the same concept in two different canvases is not linked.
- Scanned (image-only) PDFs are not supported; there is no OCR.
- The Gemini free tier has rate limits and occasional 503s. Retries and the optional fallback model handle most of these, but throughput is limited. Free-tier prompts may also be used by Google to improve their products, so do not ingest private or sensitive notes.
- Verification emails sent through Gmail are capped at roughly 500 per day. Use a transactional email service with a verified domain for real users.
- Large graphs are not virtualized yet.

## Notes for contributors

- Do not add `export const runtime = "nodejs"` to route handlers: this project has `cacheComponents` enabled, which rejects it (route handlers run on Node by default).
- The worker uses relative imports (`../lib/...`) because `tsx` does not resolve the `@/` path alias.
- After changing `schema.prisma`, regenerate the client with `npx prisma generate` and check new migrations for a stray `DROP INDEX "node_embedding_hnsw"`.

## Roadmap

- [x] Ingestion, extraction, pgvector deduplication, citations
- [x] Canvas, editing, semantic search, incremental layout
- [x] Authentication with email verification, password reset
- [x] History, undo, soft delete, semantic chunking
- [ ] Measure and document latency, large-graph performance, and merge and extraction accuracy
- [ ] "Add notes to this map": merge new sources into an existing canvas
- [ ] Virtualized rendering for very large graphs
- [ ] Typed relationships between concepts and question answering over the graph
- [ ] Stretch: real-time collaboration (Yjs / Automerge)