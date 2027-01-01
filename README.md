# ModelPulse

Tracks what's new and trending in AI: models, research papers and open-source repos,
with a plain-English summary on every item.

## How it fits together

```mermaid
flowchart LR
  sources["Hugging Face, arXiv, GitHub"] --> ingest
  subgraph actions["GitHub Actions, every 2 hours"]
    ingest["Collect, merge, link, score"] --> ai["AI summaries"] --> digest["Weekly digest, monthly report, prices"]
  end
  digest --> db[("MongoDB Atlas")]
  db --> site["Next.js site on Vercel"]
  digest -. "refresh pages" .-> site
  site --> visitors["Visitors and search engines"]
```

Collection runs in GitHub Actions rather than on Vercel, because it takes longer than a Vercel function may run.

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
| `npm run social:preview` | Show what would be posted on social networks now. Sends nothing |
| `npm run seed` | Add or refresh the sample items |
| `npm run seed:clear` | Remove the sample items |
| `npm test` | Unit and database tests |
| `npm run test:e2e` | Browser test of the built site. Needs `npm run build`, a filled database and, once, `npx playwright install chromium` |
| `npm run lint` / `npm run typecheck` | Code checks |

Seeding only touches items whose source id starts with `sample-`. It refuses to run
against a database that isn't on your machine unless you add `-- --allow-remote`.

## How collection works

`npm run ingest` asks each source for its items, checks and converts them to one shape,
merges duplicates, saves them, and links models and repos to their paper. Running it again updates items instead of adding
copies. Items a source stops returning for 14 days are marked stale. Every run is
recorded in the `ingestruns` collection.

A paper found on both arXiv and Daily Papers is stored once, under its arXiv id. Besides the last days, the 50 papers that trend on Hugging
Face are read, whatever their age.

New Hugging Face uploads with no likes are skipped unless they state a task and a license.

GitHub repos come from several searches. Forks and archived repos are always skipped.

- **By topic:** under 30 days old, at least 10 stars, and tagged with an AI topic such as `llm` or `ai-agents`.
- **Popular and new:** under 90 days old with at least 1,000 stars, in any language. Many popular repos have
  no topics. `ingest/relevance.ts` keeps AI projects and developer tools, judging by name, description and topics, or else by the README.
- **Popular and older:** up to a year old with at least 5,000 stars, up to three years with 10,000, and any age with 10,000 and the topic
  `ai` or `llm`, judged the same way. Those over a year old must be about AI. Some projects take off long after they were made. They are not announced as new.
- **Trending today:** whatever is on GitHub's daily Trending pages and about AI, however few stars it has. Only the addresses that GitHub's
  `robots.txt` allows are read.
- **By name:** the well-known frameworks in `lib/frameworks.ts`, whatever their age.

Repos that Daily Papers lists as a paper's code are fetched and linked too.

Models and repos with a blocked word in their name or tags, such as "uncensored", are hidden: they get no page, summary or
place in the digest. The words are in `ingest/blocklist.ts`. Removing a word doesn't bring back items that are already hidden. Copies of well-known
projects under another account, and repos made in bulk with search-bait topics, are hidden the same way.

`ingest/lookalikes.ts` reads each repo's README once a week and hides look-alikes of famous projects that come from one known template.
`ingest/refresh.ts` asks again, once a day, for items the lists no longer return: numbers stay right, renamed projects keep their page, and
deleted ones leave the lists. `ingest/labels.ts` corrects topics that can't be right, such as "open weights" on a program.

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

### History

The detailed numbers of every run expire after 90 days. At the end of each run, the last value of each day is copied to
`dailyhistories`, which is kept for good: stars for repos, likes for models, upvotes for papers. One small document holds a
month. If a run fails, the next one fills the gap. An item's growth chart uses this history. Repos that the
searches no longer return are asked for again once a day, up to 600 per run. For models and papers a day is recorded only if their source returned them.

### Spotted early

`ingest/spotted.ts` notes each repo's first day here and its stars then, once. `/spotted` ranks the repos that were small at that moment by how many
times over they have grown, and says how many small repos did and didn't double. The limits are in `SPOTTED` in `lib/constants.ts`.

### Framework and language pages

`/frameworks`, `/frameworks/<id>` and `/languages/<id>` are made for search engines and newcomers. Their texts are written by hand in
`lib/framework-guides.ts`; stars, growth and new projects come from the database. To add a framework, add it to `lib/frameworks.ts` and
write its guide. A test fails if one is missing. Filtered lists such as `/repos?stack=rust` stay out of search results.

### Newest

`?sort=new` on `/trending`, `/models`, `/papers`, `/repos` and tag pages lists the latest first. Models need at least 3 likes
to appear there and in the moving "Just landed" strip, because many fresh uploads are tests. The age shown is the time since
the model, paper or repo was published at its source, not since ModelPulse found it.

### Weekly digest

Every run saves the week's ten fastest-growing items of each type, out of those with a summary, for `/weekly/2026-52`.
Weeks run Monday to Sunday in UTC. When a week ends its list and growth numbers stay as they were.
`/weekly` leads to the newest one.

### Monthly report

`ingest/monthly.ts` writes `/monthly/2026-12` once a day during the month, and in every run on its last day. After that it stays as it was.
Growth comes from `dailyhistories`: items published that month count from zero, older ones from the end of the month before.

### Prices and scores

`ingest/prices.ts` fetches two public lists once a day into `modelprices`: prices from OpenRouter, and scores from Arena's dataset on
Hugging Face (CC BY 4.0, credited on `/prices`). They are matched by name, and only when the version is certain; otherwise the page says
"Not tested". If a list can't be fetched, the old numbers stay and the run still succeeds.

`pricehistories` keeps the first price of every model and each later change, for good. `/prices` compares today with 30 days ago and shows a chart
for each changed model; the model's own page shows the same chart.

### Social posts

`ingest/social.ts` posts the top model, paper and repo once a day, in the first run after 13:00 UTC, to every network whose two keys are set
(see `.env.example`): Bluesky, Mastodon and Telegram. Without keys nothing is posted. An item isn't repeated for 14 days. A post is
recorded before it is sent, so a day is never posted twice.

### Adding a source

1. Read the source's API docs and terms. Use its API, never its web pages.
2. Add the adapter's name to `ADAPTERS` in `lib/constants.ts`, and its source to `SOURCES` if it is new.
3. Create `ingest/adapters/<name>.ts` with an `Adapter` (see `ingest/types.ts`):
   - `collect()` fetches the raw entries with `getJson` from `lib/http.ts`, which retries and waits on rate limits.
   - `normalize(raw)` checks one entry with zod and returns it in the shared shape. If it throws, that entry is counted as rejected.
4. Add it to the list in `ingest/adapters/index.ts`.
5. Save a real response in `tests/fixtures` and test `normalize` in `tests/ingest.test.ts`.
6. Try it: `npm run ingest -- --only <name>`.

## Put it online

Do these in order: the first build on Vercel needs a database that can be reached.

1. **MongoDB Atlas.** Create a free cluster and a database user. Under Network Access allow `0.0.0.0/0`, because Vercel and
   GitHub Actions have no fixed addresses; use a long random password. Copy the connection string and add the
   database name: `...mongodb.net/modelpulse`.
2. **GitHub secrets.** In the repository: Settings, Secrets and variables, Actions, Secrets. Add `MONGODB_URI`, `GEMINI_API_KEY`,
   `GH_SEARCH_TOKEN`, `REVALIDATE_SECRET` and, if you have one, `HF_TOKEN`. `LLM_PROVIDER`, `LLM_MODEL` and
   `AI_DAILY_LIMIT` are optional and go under Variables.
3. **First data.** Actions, Ingest, Run workflow. After that it runs by itself every 2 hours, though GitHub may start some runs late or skip them.
4. **Vercel.** Import the repository. Add `MONGODB_URI` and `REVALIDATE_SECRET` (the same value as in GitHub), then deploy.
   `vercel.json` runs the pages in Mumbai (`bom1`). Change it to the region closest to your database: every query makes that trip.
5. **Address.** Set `SITE_URL` to the site's public address in both Vercel and the GitHub secrets, then redeploy.
6. **Google Search Console.** Add the site as a URL-prefix property and verify it. The HTML file method works:
   put Google's file in `public/`. Then submit `/sitemap.xml` under Sitemaps.

`.github/workflows/ci.yml` runs lint, types, tests and the browser test on every push to `main` and every pull request.

On a private repository, Actions minutes are limited, and each scheduled run uses some. They are free on a public one,
where GitHub pauses schedules after 60 days without a commit; the Actions tab has a button to turn them back on.

## Saved items

The bookmark on a card stores the item's id in the visitor's browser (`localStorage`), so there are no accounts and nothing
about visitors is kept in the database. `/saved` loads the current cards for those ids. "Copy my list link" puts the ids after the `#`
of the address, which opens the list on another device.

Saving is also following. The browser remembers each item's number from the last time the list was opened, and asks for the new ones about once an hour.
When one grew by a tenth or more (`JUMP` in `lib/follow.ts`), the bookmark in the header gets a red dot, and `/saved` shows what grew.

## Stack finder

`/stack` asks four questions and names the frameworks that fit. The rules are written by hand in `lib/stack-finder.ts`; the answers are in the address.

## Ask

`/ask` finds matching items, framework guides, "best for" lists and prices, and lets the AI answer from those only, with source numbers. Without a key,
or when a limit is reached, visitors get the matching pages. It needs the AI key in the site's own settings (Vercel), not only in GitHub.
One visitor gets 5 answers a day and all visitors together `ASK_DAILY_LIMIT`. Visitors are counted by a hash that changes every day,
and an answer is kept for a day under a hash of its question.

## New since your last visit

The browser remembers when it was last here (`localStorage`); a visit ends after 30 minutes away. On the next visit the home page
asks for what ingest found since then, and cards found since then say "New to you". `/trending?since=<milliseconds>` lists all of it.
As in the newest lists, models need at least 3 likes. Nothing about the visitor is stored on the server.

## Follow topics

Visitors pick topics on the home page or press "Follow" on a tag page. The choice stays in the browser (`localStorage`). The home page
then shows a "For you" section, and `/trending?topics=agents,vision` lists everything with any of those tags.

## Papers with code

Hugging Face Daily Papers names the GitHub repo of many papers. Ingest keeps it (`githubRepo`), cards show "Code", and the paper's
page has a "Get the code" button. `/papers?code=1` and `/trending?code=1` list only those papers. A paper without the label may
still have code: arXiv doesn't say.

## Languages and frameworks

`/repos?stack=rust` lists repos by programming language. `/repos?framework=langchain` shows LangChain's own repo, then new repos that
name it in their topics or description. `/repos?framework=agent-frameworks` lists a whole group of frameworks. To add one, put it in
`lib/frameworks.ts` with its repo spelled exactly as on GitHub; the next ingest fetches it. Repos keep their language in `stack`,
because MongoDB's text index gives a field called `language` a meaning of its own.

## Can I run it?

Ingest stores how many parameters a model has (`params`), read from the file details Hugging Face publishes. `ingest/size.ts`
drops numbers that can't be right, such as add-ons, packed files and counts that contradict the name; those pages say
"Size unknown". Each run also looks up 200 stored models that were never checked. `lib/hardware.ts` has the list of computers
and the memory estimates. The visitor's choice stays in their browser, and `/trending?fits=<computer>` lists the models that fit.

## Compare

`/compare?m=<slug>,<slug>` puts up to three models side by side. The address holds the whole comparison, so it can be shared.
`/compare/repos?r=<slug>,<slug>` does the same for repos and puts their growth in one chart. "New stars" counts from the first day that
all of them have (`alignLines` in `lib/chart.ts`), so big and small repos share one axis. `/compare/repos/image?r=...` draws the chart as a
picture, for link previews and to download. Three is the limit because a fourth line colour can't be told apart by everyone.
Only the plain `/compare` and `/compare/repos` pages can be indexed.

## Dark only

The site always uses the dark theme. The light theme is still in the code, switched off by `LIGHT_THEME` in `app/theme.ts`.

## Comparison pages, "best for" lists and feeds

- **`/compare/<a>-vs-<b>`:** two frameworks compared. The texts in `lib/framework-pairs.ts` are written by hand; the chart and numbers come from the database.
- **`/best/<id>`:** the most liked models or repos for one job. `lib/best.ts` has the texts and says which items belong. A page with fewer than
  three items is kept out of search engines.
- **`/feed/<name>.xml`:** RSS feeds, listed in `lib/feed.ts` and explained to visitors on `/rss`.

Add a page only when there is something useful to say on it: search engines treat pages made in bulk as spam.

## Finding your way

`app/explore.ts` lists the pages that are not lists of items. The "More" menu in the header shows all of them and the home page the first eight,
so add a new page there.

## Badges

`/badge/<slug>` draws a README badge with an item's current place or growth. Model and repo pages have the code to copy under
"Get a badge". Badges are cached for an hour.

## Search engines

- Only the production site can be indexed (`VERCEL_ENV=production`). Previews and local builds send `noindex`.
- An item page is indexed only once it has its own AI summary. Filtered, searched and later list pages are never indexed;
  their canonical address is the plain page.
- `/sitemap.xml` links the page, item, tag and weekly sitemaps. `/robots.txt` blocks `/api`.
- Each item has its own share image, and structured data built in `lib/seo.ts`.
- Pages are cached for an hour. When `REVALIDATE_SECRET` is set, ingest asks the site to refresh as soon as it finishes, then visits the main pages once so they are ready.

`npm run build` reads the database, so it must be running.

## Settings (`.env`)

| Key | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `SITE_URL` | no | Public address of the site, used for links |
| `REVALIDATE_SECRET` | no | Long random text that lets ingest refresh the site's pages |
| `HF_TOKEN` | no | Raises the Hugging Face rate limit |
| `GH_SEARCH_TOKEN` | no | Raises the GitHub search limit from 10 to 30 a minute, and README reads from 60 to 5,000 an hour |
| `LLM_PROVIDER` | no | `gemini` (default), `groq` or `anthropic` |
| `LLM_MODEL` | no | Replaces the default models; several can be separated by commas |
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `ANTHROPIC_API_KEY` | for summaries | Key for the chosen provider |
| `ASK_DAILY_LIMIT` | no | Most questions the AI answers on `/ask` per day, default 30 |
| `BLUESKY_...`, `MASTODON_...`, `TELEGRAM_...` | no | Two keys per network for the daily post |
| `AI_DAILY_LIMIT` | no | Most summaries written per day, default 50 |

## Layout

| Folder | Contents |
| --- | --- |
| `app/` | Next.js site and theme (`app/globals.css`) |
| `lib/` | Database models and shared code |
| `ingest/` | Data collection: one adapter per source, plus the pipeline |
| `scripts/` | Sample data and local database |
| `tests/` | Vitest tests |
| `e2e/` | Playwright browser test |
| `.github/workflows/` | Checks on every push, and the scheduled ingest |
