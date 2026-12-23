import type { Adapter } from "../types";
import { huggingfaceModels } from "./huggingface-models";

/** Every enabled source. Add a new adapter here. */
export const adapters: Adapter[] = [huggingfaceModels];
