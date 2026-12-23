import type { Adapter } from "../types";
import { arxiv } from "./arxiv";
import { github } from "./github";
import { huggingfaceModels } from "./huggingface-models";
import { huggingfacePapers } from "./huggingface-papers";

/** Every enabled source. Add a new adapter here. arXiv goes first so its details win when papers merge. */
export const adapters: Adapter[] = [arxiv, huggingfacePapers, huggingfaceModels, github];
