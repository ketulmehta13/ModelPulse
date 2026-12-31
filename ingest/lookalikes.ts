import { DAY_MS } from "../lib/constants";
import { Item } from "../lib/models";
import { rawReadme } from "./relevance";

/**
 * Repos named after famous projects, such as "graphify" and "t3code", are made in bulk from one template to lead people
 * to a stranger's downloads. The template leaves this badge in the README. No honest repo we know of has it.
 */
const TEMPLATE = /img\.shields\.io\/badge\/keyword-/i;
const PER_RUN = 400;
const AT_ONCE = 8;
const CHECK_AGAIN_MS = 7 * DAY_MS;

/** Reads the README of repos once a week and hides the ones made from the template. Returns how many. */
export async function hideLookalikes(now: Date, getReadme = rawReadme): Promise<number> {
  const due = await Item.find({ type: "repo", source: "github", status: "active", readmeCheckedAt: { $not: { $gte: new Date(now.getTime() - CHECK_AGAIN_MS) } } })
    .sort({ firstSeenAt: -1 }).limit(PER_RUN).select("sourceId").lean();
  let hidden = 0;
  for (let i = 0; i < due.length; i += AT_ONCE) {
    await Promise.all(due.slice(i, i + AT_ONCE).map(async ({ _id, sourceId }) => {
      const copied = TEMPLATE.test(await getReadme(sourceId));
      await Item.updateOne({ _id }, { $set: { readmeCheckedAt: now, ...(copied && { status: "hidden" as const }) } });
      if (copied) hidden++;
    }));
  }
  return hidden;
}
