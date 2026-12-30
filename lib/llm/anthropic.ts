import { z } from "zod";
import { postJson } from "../http";
import { parseReply, type LlmProvider } from "./types";

// Docs: https://platform.claude.com/docs/en/api/messages
const API = "https://api.anthropic.com/v1/messages";

const replySchema = z.object({
  model: z.string(),
  stop_reason: z.string().nullable(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});

export function anthropic(key: string, model: string): LlmProvider {
  return {
    name: "anthropic",
    minGapMs: 1_500,
    async complete({ system, prompt, schema, timeoutMs = 120_000 }) {
      const raw = await postJson(API, { "x-api-key": key, "anthropic-version": "2026-10-21" }, {
        model,
        max_tokens: 16_000,
        system,
        messages: [{ role: "user", content: prompt }],
        output_config: { effort: "low", format: { type: "json_schema", schema } },
      }, timeoutMs);
      const reply = replySchema.parse(raw);
      const text = reply.content.filter((block) => block.type === "text").map((block) => block.text ?? "").join("");
      return { json: parseReply(text, reply.stop_reason ?? undefined, "end_turn"), model: reply.model };
    },
  };
}
