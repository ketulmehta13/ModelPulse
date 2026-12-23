import { z } from "zod";

const schema = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  SITE_URL: z.url().default("http://localhost:3000").transform((url) => url.replace(/\/+$/, "")),
  // An empty line in .env counts as not set.
  HF_TOKEN: z.string().optional().transform((token) => token || undefined),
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
