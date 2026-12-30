import { FinalError } from "../http";

export interface LlmRequest {
  system: string;
  prompt: string;
  /** JSON Schema the reply must follow. Keep to basic keywords: providers support different ones. */
  schema: Record<string, unknown>;
  /** How long one model may take. Set it when someone is waiting, so that the next model gets its turn. */
  timeoutMs?: number;
}

export interface LlmReply {
  /** Parsed JSON. Validate it: not every provider enforces the schema fully. */
  json: unknown;
  /** The exact model that answered. */
  model: string;
}

export interface LlmProvider {
  name: string;
  /** Pause between requests, to stay under the provider's per-minute limit. */
  minGapMs: number;
  complete(request: LlmRequest): Promise<LlmReply>;
}

/** The provider's quota is used up. Asking again soon won't help. */
export class QuotaError extends FinalError {}

/** The model answered, but not with something usable. Other requests may be fine. */
export class ReplyError extends FinalError {}

export function parseReply(text: string | undefined, stopReason: string | undefined, finished: string): unknown {
  if (stopReason !== finished || !text) throw new ReplyError(`No complete answer (${stopReason ?? "no reason given"})`);
  try {
    return JSON.parse(text);
  } catch {
    throw new ReplyError("The answer was not valid JSON");
  }
}
