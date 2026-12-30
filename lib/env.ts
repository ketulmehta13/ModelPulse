import { z } from "zod";

// An empty line in .env counts as not set.
const optionalKey = z.string().optional().transform((key) => key || undefined);

export const LLM_PROVIDERS = ["gemini", "groq", "anthropic"] as const;
const unsetIfEmpty = (value: unknown) => (value === "" ? undefined : value);

const schema = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  HF_TOKEN: optionalKey,
  GH_SEARCH_TOKEN: optionalKey,
  REVALIDATE_SECRET: optionalKey,
  LLM_PROVIDER: z.preprocess(unsetIfEmpty, z.enum(LLM_PROVIDERS).default("gemini")),
  LLM_MODEL: optionalKey,
  GEMINI_API_KEY: optionalKey,
  GROQ_API_KEY: optionalKey,
  ANTHROPIC_API_KEY: optionalKey,
  BLUESKY_HANDLE: optionalKey,
  BLUESKY_APP_PASSWORD: optionalKey,
  MASTODON_URL: z.preprocess(unsetIfEmpty, z.url({ protocol: /^https$/ }).optional()),
  MASTODON_TOKEN: optionalKey,
  TELEGRAM_BOT_TOKEN: optionalKey,
  TELEGRAM_CHAT_ID: optionalKey,
  ASK_DAILY_LIMIT: z.preprocess(unsetIfEmpty, z.coerce.number().int().min(0).default(30)),
  AI_DAILY_LIMIT: z.preprocess(unsetIfEmpty, z.coerce.number().int().min(0).default(50)),
});

/** Server-only settings. Read lazily so `next build` works without a database. */
export function env() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    // Name the keys only: values may be secrets.
    const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment (see .env.example). ${problems}`);
  }
  return result.data;
}
