import { z } from "zod";
import { postJson } from "../http";
import { parseReply, type LlmProvider } from "./types";

// Docs: https://console.groq.com/docs/structured-outputs
const API = "https://api.groq.com/openai/v1/chat/completions";

const replySchema = z.object({
  model: z.string(),
  choices: z.array(z.object({
    finish_reason: z.string().nullable(),
    message: z.object({ content: z.string().nullable() }),
  })).min(1),
});

export function groq(key: string, model: string): LlmProvider {
  return {
    name: "groq",
    minGapMs: 2_500,
    async complete({ system, prompt, schema, timeoutMs = 60_000 }) {
      const raw = await postJson(API, { authorization: `Bearer ${key}` }, {
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } },
      }, timeoutMs);
      const reply = replySchema.parse(raw);
      const { finish_reason, message } = reply.choices[0]!;
      return { json: parseReply(message.content ?? undefined, finish_reason ?? undefined, "stop"), model: reply.model };
    },
  };
}
