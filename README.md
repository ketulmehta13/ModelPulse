# ModelPulse

Tracks what's new and trending in AI: models, research papers and open-source repos,
with a plain-English summary on every item.

**Status:** step 6 of 9. Models, papers and repos are collected, linked, scored, summarised and shown.
SEO, automatic runs and the weekly digest come next.

## Run it locally

Needs Node.js 22.9 or newer. No accounts or keys, except one for AI summaries.

```bash
npm install
cp .env.example .env
npm run db:dev     # terminal 1: local MongoDB, keeps its data in .dev-db
npm run seed       # terminal 2: 30 made-up sample items, or `npm run ingest` for real data
npm run dev        # then open http://localhost:3000
```

The first `db:dev` or `test` run may download MongoDB, which can take a few minutes.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site for development |
| `npm run build` | Production build |
| `npm run db:dev` | Start a local MongoDB on port 27027 |
| `npm run ingest` | Collect real data now (`-- --only huggingface-models` for one source, `-- --only summaries` for just the AI step) |
| `npm run seed` | Add or refresh the sample items |
| `npm run seed:clear` | Remove the sample items |
| `npm test` | Unit and database tests |
| `npm run lint` / `npm run typecheck` | Code checks |

Seeding only touches items whose source id starts with `sample-`. It refuses to run
against a database that isn't on your machine unless you add `-- --allow-remote`.

## How collection works

`npm run ingest` asks each source for its items, checks and converts them to one shape,
merges duplicates, saves them, and links models and repos to their paper. Running it again updates items instead of adding
copies. Items a source stops returning for 14 days are marked stale. Every run is
recorded in the `ingestruns` collection.

A paper found on both arXiv and Daily Papers is stored once, under its arXiv id.

New Hugging Face uploads with no likes are skipped unless they state a task and a license.

GitHub repos must be under 30 days old with at least 10 stars. Forks and archived repos are skipped.

Repos that Daily Papers lists as a paper's code are fetched and linked too.

Tags come from a fixed list. Simple rules in `lib/topics.ts` pick them until the AI step does.

### AI summaries

After scoring, ingest writes summaries for the highest-scoring items, up to `AI_DAILY_LIMIT` a day.
It takes the top model, paper and repo in turn, because scores only compare within a type.

- **Input:** the title plus the paper's abstract, the Hugging Face model card or the GitHub README (first 12,000 characters).
- **Checks:** three sentences, tags from the fixed list, no links, no copied sentences, and no digits that the source
  doesn't contain. A rejected answer gets one more try. After that, the item stays without a summary for a week.
- **Cache:** a hash of the input is stored. Unchanged items are never summarised again; items are compared once a week.
- **Not covered:** items with under 200 characters of source text are skipped rather than guessed at.

These checks can't catch every mistake, for example a wrong claim without a number.

Providers live in `lib/llm`. Each is one small file that turns a prompt and a JSON schema into a reply.

### Trending score

Every run stores each item's likes, upvotes or stars. The score uses how much that number
grew in the last 24 hours (counted double) and 7 days, on a log scale, plus a small boost
for items under 14 days old. Scores run from 0 to 100 within each type. Growth for older
items needs at least two runs, and becomes accurate after a week of regular runs.

## Settings (`.env`)

| Key | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `SITE_URL` | no | Public address of the site, used for links |
| `HF_TOKEN` | no | Raises the Hugging Face rate limit |
| `GH_SEARCH_TOKEN` | no | Raises the GitHub search limit from 10 to 30 a minute, and README reads from 60 to 5,000 an hour |
| `LLM_PROVIDER` | no | `gemini` (default), `groq` or `anthropic` |
| `LLM_MODEL` | no | Replaces the default models; several can be separated by commas |
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `ANTHROPIC_API_KEY` | for summaries | Key for the chosen provider |
| `AI_DAILY_LIMIT` | no | Most summaries written per day, default 50 |

## Layout

| Folder | Contents |
| --- | --- |
| `app/` | Next.js site and theme (`app/globals.css`) |
| `lib/` | Database models and shared code |
| `ingest/` | Data collection: one adapter per source, plus the pipeline |
| `scripts/` | Sample data and local database |
| `tests/` | Vitest tests |
