import { HttpError } from "../http";
import { QuotaError, type LlmProvider } from "./types";

const MAX_MISSES = 2;

/** Too slow, overloaded, rate-limited, or no longer offered: another model may still answer. */
const isBusy = (error: unknown) =>
  error instanceof HttpError
    ? [404, 429, 500, 503, 529].includes(error.status)
    : error instanceof Error && error.name === "TimeoutError";

/**
 * Tries the models in order. One that was busy twice in a row goes to the back,
 * and one whose daily quota is used up is left out.
 */
export function firstAvailable(models: LlmProvider[]): LlmProvider {
  const misses = new Map(models.map((model) => [model, 0]));
  const usedUp = new Set<LlmProvider>();
  const isBackup = (model: LlmProvider) => Number(misses.get(model)! >= MAX_MISSES);
  return {
    name: models[0]!.name,
    minGapMs: models[0]!.minGapMs,
    async complete(request) {
      let last: unknown;
      const order = models.filter((model) => !usedUp.has(model)).sort((a, b) => isBackup(a) - isBackup(b));
      for (const model of order) {
        try {
          const reply = await model.complete(request);
          misses.set(model, 0);
          return reply;
        } catch (error) {
          if (error instanceof QuotaError) usedUp.add(model);
          else if (isBusy(error)) misses.set(model, misses.get(model)! + 1);
          else throw error;
          last = error;
        }
      }
      if (usedUp.size === models.length) throw new QuotaError("Today's free quota is used up on every model");
      throw last;
    },
  };
}
