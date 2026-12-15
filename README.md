# NexusGraph

**AI-powered semantic knowledge graph engine.** Paste unstructured notes and NexusGraph turns them into a structured concept tree, using an LLM to extract concepts and vector embeddings to merge duplicates across sources.

> **Status:** In development (personal / portfolio project). The ingestion → extraction → deduplication → persistence pipeline works end to end. The interactive canvas and semantic search are next.

---


## How it works

```
POST /api/sources ──► Source saved (Postgres) ──► job queued (BullMQ / Redis)
                                                       │
                                                       ▼
                                                  Worker
              chunk text ─► Gemini extracts concept tree (JSON, Zod-validated)
                       ─► embed each concept (gemini-embedding-001, 768-d)
                       ─► pgvector cosine search for the nearest existing node
                       ─► similarity ≥ threshold ? merge + add citation
                                                 : create node under its parent
```

Every concept keeps a **citation** to each source that contributed to it, and every structural change is logged to an append-only **GraphEvent** table (audit history).

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend / API | Next.js (App Router, TypeScript) |
| Database | PostgreSQL on Neon + `pgvector` (HNSW index, cosine distance) |
| ORM | Prisma 7 (driver adapter: `@prisma/adapter-pg`) |
| Queue | BullMQ + Redis |
| LLM + embeddings | Google Gemini API (free tier): a Flash model for extraction, `gemini-embedding-001` truncated to 768 dimensions |
| Validation | Zod |

## Features so far

- Text ingestion through a REST endpoint (`.txt` / `.md` / `.pdf` upload is planned)
- Paragraph-aware chunking for long inputs
- LLM extraction of a hierarchical concept tree, with a strict JSON schema and validation
- Malformed LLM output is logged and skipped without crashing the job
- Embedding-based deduplication with pgvector (configurable merge threshold)
- Guard against merging a node into its own ancestors
- Source citations per node and a `GraphEvent` audit log (`NODE_CREATED` / `NODE_MERGED`)
- **Incremental layout (FR-15):** node positions are stored, and when new concepts arrive only they are placed (under their parent, in the first free slot). Nodes already on the canvas never move; "Reset layout" is the one action that lays everything out again
- **History and undo (FR-12):** a History panel on each canvas lists renames, style changes, deletes and merges. Undo (button, panel, or Ctrl/Cmd+Z) reverts the most recent change first. Deletes are soft (`Node.deletedAt`), so a deleted concept and its sub-concepts come back exactly where they were; undoing a merge splits the concept back out and moves the children grafted by that merge
- Background processing with 3 retries and exponential backoff (rides out Gemini 429/503 spikes)

## Data model

- **Source**: `id, title, rawText, type, status (PENDING | PROCESSING | DONE | FAILED), createdAt`
- **Node**: `id, label, embedding vector(768), parentId (self-relation), createdAt, updatedAt`
- **Citation**: `id, nodeId, sourceId`, unique per `(nodeId, sourceId)`
- **GraphEvent**: `id, type, payload (JSON), sourceId, undoneAt, createdAt`
- **Node** also has `x, y, color, icon` (canvas state) and `deletedAt` (soft delete)

## Getting started

### Prerequisites

- Node.js 20.19+, 22.12+, or 24+ (required by Prisma 7)
- Docker (for Redis)
- A [Neon](https://neon.com) project (free tier works; pgvector is supported)
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) (no billing required)

### 1. Install

```bash
npm install
```

Keep `prisma` and `@prisma/client` on the **same major version (7)**. Prisma 8 uses a different migration workflow.

### 2. Configure environment

```bash
cp .env.example .env
```

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string (host contains `-pooler`), used at runtime |
| `DIRECT_URL` | Neon **direct** connection string (no `-pooler`), used by Prisma migrations |
| `REDIS_URL` | e.g. `redis://localhost:6380` |
| `GEMINI_API_KEY` | From Google AI Studio |
| `GEMINI_MODEL` | An explicit Flash model code available to your key (e.g. `gemini-2.5-flash`) |
| `EMBED_DIM` | `768`, which must match the `vector(768)` column |
| `MERGE_THRESHOLD` | Cosine similarity needed to merge two concepts (default `0.95`) |

Prisma's CLI reads `.env` (not `.env.local`). Never commit it.

### 3. Start Redis

```bash
docker compose up -d
```

### 4. Apply migrations

```bash
npx prisma migrate deploy
npx prisma generate
```

> The init migration enables the extension (`CREATE EXTENSION IF NOT EXISTS vector;`) and creates the HNSW index. Prisma can't represent pgvector indexes in `schema.prisma`, so if you run `migrate dev` after a schema change, it may generate a `DROP INDEX "node_embedding_hnsw"`. Use `migrate dev --create-only`, delete that line from the new SQL file, then run `migrate deploy`.

### 5. Run

```bash
npm run dev      # terminal 1: Next.js app / API
npm run worker   # terminal 2: BullMQ worker
```

## API

### `POST /api/sources`

Submit text for processing. Returns `202` immediately.

```bash
curl -X POST localhost:3000/api/sources \
  -H "Content-Type: application/json" \
  -d '{"title":"ML basics","text":"Machine learning is a subset of AI. Supervised learning uses labeled data, for example classification and regression. Unsupervised learning finds structure in unlabeled data, such as clustering."}'
# → {"id":"...","status":"PENDING"}
```

### `GET /api/sources/:id`

Check processing status: `PENDING → PROCESSING → DONE` (or `FAILED` after 3 failed attempts).

## Deduplication: how the threshold was chosen

Concepts are merged when the cosine similarity between their embeddings is at or above `MERGE_THRESHOLD`.

During testing, an initial threshold of 0.85 collapsed related-but-distinct concepts into each other: different concepts in the same domain scored 0.85–0.91. Raising it to **0.95**, together with a stricter extraction prompt (short noun-phrase labels, Title Case, standard names, no filler such as "Overview"), gave a clean tree. In the test data:

- Highest similarity between two *different* concepts: ~0.90
- Similarity of genuine duplicates after label normalization: 1.00

The worker logs `[match] "<new label>" ~ "<nearest label>" sim=<score>` for every concept, which makes it easy to tune the threshold against real data.

## Project structure

```
prisma/
  schema.prisma
  migrations/                # init migration includes the vector extension + HNSW index
prisma.config.ts             # Prisma 7 CLI config (uses DIRECT_URL)
src/
  app/api/sources/           # POST (ingest) and [id]/ GET (status)
  lib/
    db.ts                    # Prisma client (pg driver adapter)
    llm.ts                   # Gemini extraction + embeddings
    chunk.ts                 # paragraph-aware chunker
    queue.ts                 # BullMQ queue + Redis connection
  worker/index.ts            # extraction → embedding → merge/create pipeline
docker-compose.yml           # Redis
```

## Roadmap

- [x] Phase 1: ingestion, chunking, LLM extraction, Prisma schema
- [x] Phase 2: pgvector deduplication, merging, citations, audit log
- [ ] Graph read endpoint (nodes + edges for the UI)
- [ ] Phase 3: interactive canvas with tldraw (render, drag, edit, annotate nodes)
- [ ] File upload (`.txt`, `.md`, `.pdf`)
- [ ] Phase 4: semantic search returning relevant subgraphs, incremental re-layout, performance tuning
- [ ] Manual review / undo for merges
- [ ] Stretch: real-time collaboration (Yjs / Automerge)

## Known limitations

- Embeddings use only the concept label. Vague labels can cause false merges, and merging relies partly on the LLM normalizing names consistently. Embedding the label together with its parent's label is a planned improvement if this shows up in real data.
- The Gemini free tier has rate limits and occasional 503s; retries handle these but throughput is limited.
- Free-tier prompts may be used by Google to improve their products, so don't ingest private or sensitive notes.

## Notes for contributors

- Do not add `export const runtime = "nodejs"` to route handlers: this project has `cacheComponents` enabled, which rejects it (route handlers run on Node by default).
- The worker uses relative imports (`../lib/...`) because `tsx` doesn't resolve the `@/` path alias.

## Tests

```bash
npm test                      # unit tests (chunking, layout); DB tests are skipped
NG_TEST_DB=1 DATABASE_URL=postgresql://... npx tsx --test scripts/history.db.test.ts
```

The history tests need a throwaway Postgres with pgvector and all migrations applied (`npx prisma migrate deploy`).
