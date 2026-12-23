import { connectDb } from "@/lib/db";
import { ITEM_TYPES, type ItemType } from "@/lib/constants";
import { Item } from "@/lib/models";

// Placeholder that proves the theme and database work. The real home page is step 5.
export const dynamic = "force-dynamic";

const LABEL: Record<ItemType, string> = { model: "Models", paper: "Papers", repo: "Repos" };

async function loadTop() {
  try {
    await connectDb();
    return await Promise.all(
      ITEM_TYPES.map(async (type) => ({
        type,
        items: await Item.find({ type, status: "active" })
          .sort({ "trend.score": -1, _id: -1 })
          .limit(3)
          .select("title description aiTags")
          .lean(),
      })),
    );
  } catch (error) {
    console.error("Home: database unavailable", error);
    return null;
  }
}

export default async function Home() {
  const groups = await loadTop();
  return (
    <>
      <section className="theme-hero p-6 sm:p-10">
        <h1 className="text-3xl font-bold sm:text-[length:var(--text-title)]">What&apos;s trending in AI</h1>
        <p className="mt-2 max-w-xl">New models, papers and repos, explained in plain English.</p>
      </section>
      {!groups && <p role="alert" className="theme-card mt-8 p-5">The database is not reachable. Start it with npm run db:dev.</p>}
      {groups?.map(({ type, items }) => (
        <section key={type} className="mt-10">
          <h2 className="text-xl font-bold">{LABEL[type]}</h2>
          {items.length === 0 && <p className="mt-3 text-muted-foreground">Nothing here yet. Run npm run seed.</p>}
          <ul className="mt-3 grid gap-4 sm:grid-cols-3">
            {items.map((item) => (
              <li key={String(item._id)} className="theme-card p-5">
                <h3 className="font-semibold break-words">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {item.aiTags.map((tag) => <li key={tag} className="theme-chip px-3 py-1 text-xs">{tag}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
