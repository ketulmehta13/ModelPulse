# ModelPulse

Tracks what's new and trending in AI: models, research papers and open-source repos,
with a plain-English summary on every item.

**Status:** step 1 of 9. The database models, sample data and theme are in place.
Data collection, the real pages and AI summaries come next.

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
| `npm run seed` | Add or refresh the sample items |
| `npm run seed:clear` | Remove the sample items |
| `npm test` | Unit and database tests |
| `npm run lint` / `npm run typecheck` | Code checks |

Seeding only touches items whose source id starts with `sample-`. It refuses to run
against a database that isn't on your machine unless you add `-- --allow-remote`.

## Settings (`.env`)

| Key | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `SITE_URL` | no | Public address of the site, used for links |

## Layout

| Folder | Contents |
| --- | --- |
| `app/` | Next.js site and theme (`app/globals.css`) |
| `lib/` | Database models and shared code |
| `scripts/` | Sample data and local database |
| `tests/` | Vitest tests |
