import { env } from "../env";
import { anthropic } from "./anthropic";
import { firstAvailable } from "./fallback";
import { gemini } from "./gemini";
import { groq } from "./groq";
import type { LlmProvider } from "./types";

export * from "./types";

/** Free Gemini models are often overloaded, so there are spares. The other two are steady. */
const DEFAULT_MODELS = {
  gemini: "gemini-flash-latest,gemini-flash-lite-latest,gemini-3.1-flash-lite",
  groq: "openai/gpt-oss-120b",
  anthropic: "claude-opus-5-6",
};

/** For when someone is waiting: the small ones answer in about a second. */
const QUICK_MODELS = { ...DEFAULT_MODELS, gemini: "gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest" };

/** The provider chosen in .env, or null if its key isn't set. Server-side only. */
export function getLlm({ quick = false } = {}): LlmProvider | null {
  const { LLM_PROVIDER, LLM_MODEL, GEMINI_API_KEY, GROQ_API_KEY, ANTHROPIC_API_KEY } = env();
  const [create, key] = {
    gemini: [gemini, GEMINI_API_KEY] as const,
    groq: [groq, GROQ_API_KEY] as const,
    anthropic: [anthropic, ANTHROPIC_API_KEY] as const,
  }[LLM_PROVIDER];
  if (!key) return null;
  const models = (LLM_MODEL ?? (quick ? QUICK_MODELS : DEFAULT_MODELS)[LLM_PROVIDER]).split(",").map((name) => name.trim()).filter(Boolean);
  return firstAvailable(models.map((model) => create(key, model)));
}
