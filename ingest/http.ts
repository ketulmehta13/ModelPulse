import { env } from "../lib/env";

const TIMEOUT_MS = 30_000;
const MAX_WAIT_MS = 90_000; // GitHub search limits reset every minute

export class HttpError extends Error {
  constructor(readonly status: number, url: string, readonly retryAfterMs?: number) {
    super(`HTTP ${status} from ${new URL(url).host}`);
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Network problems, timeouts, rate limits and server errors may pass; other 4xx will not.
 * GitHub also reports rate limits as 403, but then says when to try again.
 */
function canRetry(error: unknown): boolean {
  if (!(error instanceof HttpError)) return true;
  if (error.status === 403) return error.retryAfterMs !== undefined;
  return error.status === 408 || error.status === 429 || error.status >= 500;
}

/** Runs `task`, then retries up to 3 times, waiting 1s, 2s and 4s by default, or as long as the server asks. */
export async function withRetry<T>(task: () => Promise<T>, { retries = 3, baseMs = 1_000 } = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= retries || !canRetry(error)) throw error;
      const asked = error instanceof HttpError ? error.retryAfterMs : undefined;
      await sleep(Math.min(Math.max(asked ?? baseMs * 2 ** attempt, baseMs), MAX_WAIT_MS));
    }
  }
}

/** How long the server asks us to wait, from Retry-After or GitHub's rate-limit headers. */
function waitFrom(headers: Headers): number | undefined {
  const seconds = Number(headers.get("retry-after"));
  if (seconds > 0) return seconds * 1_000;
  const reset = Number(headers.get("x-ratelimit-reset"));
  if (headers.get("x-ratelimit-remaining") === "0" && reset > 0) return Math.max(0, reset * 1_000 - Date.now()) + 1_000;
  return undefined;
}

/** One request, no retry. Throws HttpError unless the answer is 2xx. */
export async function fetchOnce(url: string, headers: Record<string, string> = {}): Promise<Response> {
  const response = await fetch(url, {
    headers: { "user-agent": "ModelPulse", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new HttpError(response.status, url, waitFrom(response.headers));
  return response;
}

export function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  return withRetry(async () => (await fetchOnce(url, { accept: "application/json", ...headers })).json());
}

export function huggingfaceHeaders(): Record<string, string> {
  const token = env().HF_TOKEN;
  return token ? { authorization: `Bearer ${token}` } : {};
}
