import { Item } from "../lib/models";

/** Hides a model or repo when its name or one of its tags contains one of these. Upper and lower case are the same. */
const BLOCKED = ["uncensored", "abliterat", "nsfw"];

/** Checked in the name only, because security tools and guides use these as tags. */
const BLOCKED_IN_NAME = ["jailbreak"];

const anyOf = (words: string[]) => new RegExp(words.join("|"), "i");

/** Papers are left alone: research about these subjects is welcome. Returns how many items were newly hidden. */
export async function hideBlocked(): Promise<number> {
  const result = await Item.updateMany(
    {
      type: { $in: ["model", "repo"] },
      status: { $ne: "hidden" },
      $or: [{ title: anyOf([...BLOCKED, ...BLOCKED_IN_NAME]) }, { tags: anyOf(BLOCKED) }],
    },
    { $set: { status: "hidden" } },
  );
  return result.modifiedCount;
}
