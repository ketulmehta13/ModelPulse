# ModelPulse

Tracks what's new and trending in AI: models, research papers and open-source repos,
with a plain-English summary on every item.

**Status:** step 3 of 9. Models come from Hugging Face, papers from arXiv and
Hugging Face Daily Papers. Repos, trending scores, the real pages and AI summaries come next.

## Run it locally

Needs Node.js 22.9 or newer. No accounts or keys.

```bash
npm install
cp .env.example .env
npm run db:dev     # terminal 1: local MongoDB, keeps its data in .dev-db
npm run seed       # terminal 2: adds 30 made-up sample items
npm run dev        # then open http://localhost:3000
```

The first `db:dev` or `test` run may download MongoDB, which can take a few minutes.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site for development |
| `npm run build` | Production build |
| `npm run db:dev` | Start a local MongoDB on port 27027 |
| `npm run ingest` | Collect real data now (`-- --only huggingface-models` for one source) |
| `npm run seed` | Add or refresh the sample items |
| `npm run seed:clear` | Remove the sample items |
| `npm test` | Unit and database tests |
| `npm run lint` / `npm run typecheck` | Code checks |

Seeding only touches items whose source id starts with `sample-`. It refuses to run
against a database that isn't on your machine unless you add `-- --allow-remote`.

## How collection works

`npm run ingest` asks each source for its items, checks and converts them to one shape,
merges duplicates, saves them, and links models to their paper. Running it again updates items instead of adding
copies. Items a source stops returning for 14 days are marked stale. Every run is
recorded in the `ingestruns` collection.

A paper found on both arXiv and Daily Papers is stored once, under its arXiv id.

New Hugging Face uploads with no likes are skipped unless they state a task and a license.

## Settings (`.env`)

| Key | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `SITE_URL` | no | Public address of the site, used for links |
| `HF_TOKEN` | no | Raises the Hugging Face rate limit |

## Layout

| Folder | Contents |
| --- | --- |
| `app/` | Next.js site and theme (`app/globals.css`) |
| `lib/` | Database models and shared code |
| `ingest/` | Data collection: one adapter per source, plus the pipeline |
| `scripts/` | Sample data and local database |
| `tests/` | Vitest tests |
