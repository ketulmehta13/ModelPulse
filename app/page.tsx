import Link from "next/link";
import { connectDb } from "@/lib/db";
import { ITEM_TYPES, type ItemType } from "@/lib/constants";
import { Item } from "@/lib/models";
import { card, chip, primaryButton, secondaryButton, TYPE_BADGE } from "./ui";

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
      <section className="hero-glow py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          What&apos;s trending in AI
        </h1>
        <p className="mt-3 max-w-xl text-muted-foreground sm:text-lg">
          New models, papers and repos, explained in plain English.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/#model" className={primaryButton}>Browse models</Link>
          <Link href="/#paper" className={secondaryButton}>Browse papers</Link>
        </div>
      </section>
      {!groups && (
        <p role="alert" className={`${card} p-5`}>The database is not reachable. Start it with npm run db:dev.</p>
      )}
      {groups?.map(({ type, items }) => (
        <section key={type} id={type} className="mb-10 scroll-mt-20">
          <h2 className="text-xl font-semibold tracking-tight">{LABEL[type]}</h2>
          {items.length === 0 && <p className="mt-3 text-muted-foreground">Nothing here yet. Run npm run seed.</p>}
          <ul className="mt-3 grid gap-4 sm:grid-cols-3">
            {items.map((item) => (
              <li key={String(item._id)} className={`${card} p-5`}>
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_BADGE[type].className}`}>
                  {TYPE_BADGE[type].label}
                </span>
                <h3 className="mt-3 font-semibold break-words">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {item.aiTags.map((tag) => <li key={tag} className={chip}>{tag}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
