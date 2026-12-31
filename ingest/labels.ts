import type { AiTag } from "../lib/constants";
import { Item } from "../lib/models";
import { checkedTopics } from "../lib/topics";

/** Corrects topics that can't be right, for everything the AI has labelled. Returns how many items changed. */
export async function correctTopics(): Promise<number> {
  const items = await Item.find({ status: { $ne: "hidden" }, "ai.summary": { $exists: true } })
    .select("type sourceId title description abstract ai.summary aiTags pipelineTag params").lean();
  const changes = items.flatMap((item) => {
    const aiTags = checkedTopics([...item.aiTags] as AiTag[], {
      type: item.type, title: item.title, sourceId: item.sourceId, pipelineTag: item.pipelineTag, params: item.params,
      text: [item.description, item.abstract, item.ai?.summary].filter(Boolean).join(" "),
    });
    return aiTags.join() === item.aiTags.join() ? [] : [{ updateOne: { filter: { _id: item._id }, update: { $set: { aiTags } } } }];
  });
  if (changes.length) await Item.bulkWrite(changes, { ordered: false });
  return changes.length;
}
