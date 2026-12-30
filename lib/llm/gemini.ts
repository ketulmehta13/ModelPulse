import { z } from "zod";
import { HttpError, postJson } from "../http";
import { parseReply, QuotaError, type LlmProvider } from "./types";

// Docs: https://aistudio.google.com/docs/structured-output (checked against live responses, December 2026)
const API = "https://generativelanguage.googleapis.com/v1beta/models";

const replySchema = z.object({
  modelVersion: z.string().optional(),
  candidates: z.array(z.object({
    finishReason: z.string().optional(),
    content: z.object({
      parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })).default([]),
    }).optional(),
  })).default([]),
});

/** Gemini puts the details of a 429 in the body: which quota ran out and how long to wait. */
function explain(error: unknown): unknown {
  if (!(error instanceof HttpError) || error.status !== 429) return error;
  if (/PerDay/i.test(error.body)) return new QuotaError("Gemini's daily free quota is used up");
  const seconds = Number(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(error.body)?.[1]);
  return seconds > 0 ? new HttpError(429, API, (seconds + 1) * 1_000, error.body) : error;
}

export function gemini(key: string, model: string): LlmProvider {
  return {
    name: "gemini",
    minGapMs: 6_500,
    async complete({ system, prompt, schema, timeoutMs = 30_000 }) {
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
      };
      const raw = await postJson(`${API}/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": key }, body, timeoutMs)
        .catch((error) => { throw explain(error); });
      const { candidates: [first], modelVersion } = replySchema.parse(raw);
      const text = first?.content?.parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
      return { json: parseReply(text, first?.finishReason, "STOP"), model: modelVersion ?? model };
    },
  };
}
