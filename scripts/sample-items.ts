import type { AiTag, ItemType, Level } from "../lib/constants";

/**
 * Invented items for local development. Names, numbers and summaries are made up,
 * and every sourceId starts with "sample-" so real data is never touched. The exceptions are
 * LangChain and LlamaIndex: a well-known framework is recognised by its real name.
 */
export interface SampleItem {
  key: string;
  type: ItemType;
  owner: string;
  name: string;
  description: string;
  tags: string[];
  aiTags: AiTag[];
  level: Level;
  /** Main metric now: downloads, upvotes or stars. */
  total: number;
  /** Share of the total gained over the last 30 days. */
  growth: number;
  ageDays: number;
  license?: string;
  pipelineTag?: string;
  /** Billions of parameters. Left out for a model of unknown size. */
  billions?: number;
  /** Key of the paper this model or repo belongs to. */
  paper?: string;
  /** Left without an AI summary, to exercise the noindex path. */
  pending?: boolean;
  /** Repos only: programming language, as GitHub spells it, and framework ids from lib/frameworks.ts. */
  language?: string;
  frameworks?: string[];
}

type Extra = Partial<Pick<SampleItem, "license" | "pipelineTag" | "billions" | "paper" | "pending" | "language" | "frameworks">>;
const make =
  (type: ItemType) =>
  (key: string, owner: string, name: string, description: string, aiTags: AiTag[], level: Level,
    [total, growth, ageDays]: [number, number, number], extra: Extra = {}): SampleItem => ({
    key, type, owner, name, description, aiTags, level, total, growth, ageDays,
    tags: [...aiTags, "sample"], ...extra,
  });
const paper = make("paper");
const model = make("model");
const repo = make("repo");

export const sampleItems: SampleItem[] = [
  paper("p-sparse", "Mira Oduya, Jonas Feld", "Sparse Routing for Long-Context Language Models", "We study a routing layer that lets a language model read only the relevant parts of a long input.", ["llm"], "advanced", [212, 0.9, 5]),
  paper("p-agent", "Lena Sato, Omar Reyes", "Agents That Ask: Clarifying Questions Before Tool Use", "We train tool-using agents to ask a short question when an instruction is ambiguous.", ["agents", "llm"], "intermediate", [164, 0.8, 3]),
  paper("p-diff", "Ivo Marek, Tessa Lind", "Few-Step Diffusion with Consistent Noise Schedules", "A schedule that keeps image quality stable when a diffusion model is limited to a few steps.", ["diffusion", "vision"], "advanced", [98, 0.5, 12]),
  paper("p-rag", "Priya Nair, Daniel Kosta", "Retrieval That Knows When to Stop", "A retrieval method that decides how many documents a question needs before answering.", ["rag", "llm"], "intermediate", [143, 0.7, 6]),
  paper("p-robot", "Hana Vogel, Luis Prado", "Learning Household Tasks from Short Videos", "Robots learn simple household tasks from brief human demonstrations on video.", ["robotics", "vision"], "advanced", [77, 0.4, 16]),
  paper("p-speech", "Noor Haddad, Eli Brandt", "Streaming Speech Recognition for Low-Resource Languages", "A streaming recogniser that shares sound units between related languages.", ["audio"], "advanced", [56, 0.6, 9]),
  paper("p-bench", "Rosa Lindqvist, Kenji Abe", "A Benchmark for Everyday Reasoning in Charts", "A test set of questions people ask about ordinary charts, with human-checked answers.", ["benchmark", "multimodal"], "beginner", [121, 1, 2]),
  paper("p-safe", "Adaeze Cole, Martin Ruiz", "Measuring Over-Refusal in Aligned Models", "We measure how often safety-tuned models decline harmless requests, and why.", ["safety", "llm"], "intermediate", [109, 0.6, 8]),
  paper("p-data", "Yuki Tan, Clara Moss", "An Open Multilingual Dataset of Public Documents", "A cleaned and documented collection of public documents in many languages.", ["dataset"], "beginner", [64, 0.3, 20]),
  paper("p-small", "Anton Weiss, Fatima Zahid", "Teaching Small Models to Check Their Work", "Small language models improve when trained to verify an answer before giving it.", ["small-model", "llm"], "intermediate", [31, 1, 1], { pending: true }),

  model("m-router", "sample-northlight", "Router-8B-Instruct", "An instruction-tuned text model with a routing layer for long inputs.", ["llm", "open-weights"], "intermediate", [184000, 0.8, 4], { license: "apache-2.0", pipelineTag: "text-generation", paper: "p-sparse", billions: 8 }),
  model("m-router-s", "sample-northlight", "Router-1B", "The small version of Router, sized for laptops.", ["llm", "small-model", "open-weights"], "beginner", [96000, 0.7, 4], { license: "apache-2.0", pipelineTag: "text-generation", paper: "p-sparse", billions: 1 }),
  model("m-ask", "sample-kitelab", "AskFirst-70B", "A tool-using assistant that asks before acting on unclear requests.", ["agents", "llm", "open-weights"], "intermediate", [41000, 0.95, 2], { license: "mit", pipelineTag: "text-generation", paper: "p-agent", billions: 70 }),
  model("m-image", "sample-paintbox", "Fewstep-XL", "Text-to-image model tuned to work in a handful of steps.", ["diffusion", "vision", "open-weights"], "intermediate", [152000, 0.4, 11], { license: "openrail", pipelineTag: "text-to-image", paper: "p-diff" }),
  model("m-embed", "sample-kitelab", "Compact-Embed-v2", "Sentence embeddings for search and retrieval on modest hardware.", ["rag", "small-model", "open-weights"], "beginner", [420000, 0.2, 28], { license: "apache-2.0", pipelineTag: "feature-extraction", paper: "p-rag" }),
  model("m-speech", "sample-voxfield", "Stream-ASR-Base", "Live speech recognition with low delay.", ["audio", "open-weights"], "intermediate", [38000, 0.5, 9], { license: "cc-by-4.0", pipelineTag: "automatic-speech-recognition", paper: "p-speech" }),
  model("m-chart", "sample-lumen", "ChartReader-3B", "Answers questions about charts and tables in images.", ["multimodal", "vision", "small-model"], "beginner", [27000, 1, 2], { license: "mit", pipelineTag: "image-text-to-text", billions: 3 }),
  model("m-guard", "sample-harbor", "Guard-Mini", "A small classifier that flags unsafe prompts and replies.", ["safety", "small-model"], "beginner", [73000, 0.3, 18], { license: "apache-2.0", pipelineTag: "text-classification" }),
  model("m-voice", "sample-voxfield", "Narrate-TTS", "Natural text-to-speech with adjustable pace.", ["audio"], "beginner", [59000, 0.6, 7], { license: "cc-by-nc-4.0", pipelineTag: "text-to-speech" }),
  model("m-new", "sample-lumen", "Lumen-Vision-Preview", "Preview of an image understanding model.", ["vision", "multimodal"], "intermediate", [1800, 1, 1], { license: "other", pipelineTag: "image-text-to-text", pending: true }),

  repo("r-router", "sample-northlight", "router", "Training and inference code for the Router models.", ["llm", "tooling"], "advanced", [3400, 0.8, 5], { language: "Python", license: "apache-2.0", paper: "p-sparse" }),
  repo("r-ask", "sample-kitelab", "askfirst", "Agent framework that adds clarifying questions to tool calls.", ["agents", "tooling"], "intermediate", [5200, 0.9, 3], { language: "TypeScript", frameworks: ["langchain"], license: "mit", paper: "p-agent" }),
  repo("r-rag", "sample-stacks", "ragkit", "Building blocks for retrieval pipelines, with evaluation included.", ["rag", "tooling"], "beginner", [7800, 0.3, 26], { language: "Python", frameworks: ["langchain", "qdrant"], license: "mit", paper: "p-rag" }),
  repo("r-diff", "sample-paintbox", "fewstep", "Reference code for few-step image generation.", ["diffusion", "vision"], "advanced", [2100, 0.5, 12], { license: "apache-2.0", paper: "p-diff" }),
  repo("r-serve", "sample-stacks", "tinyserve", "Serve small language models from a single binary.", ["tooling", "small-model", "llm"], "intermediate", [6100, 0.7, 10], { language: "Rust", license: "apache-2.0" }),
  repo("r-eval", "sample-lumen", "evalboard", "Run model evaluations and compare results side by side.", ["benchmark", "tooling"], "beginner", [1900, 0.6, 14], { license: "mit" }),
  repo("r-robot", "sample-armature", "home-tasks", "Simulation environments for household robot tasks.", ["robotics"], "advanced", [880, 0.4, 16], { license: "bsd-3-clause", paper: "p-robot" }),
  repo("r-voice", "sample-voxfield", "live-captions", "Desktop live captions that run fully offline.", ["audio", "tooling"], "beginner", [4300, 0.95, 6], { license: "gpl-3.0", paper: "p-speech" }),
  repo("r-red", "sample-harbor", "refusal-lab", "Scripts for testing when models refuse harmless requests.", ["safety", "benchmark"], "intermediate", [640, 0.5, 8], { license: "mit", paper: "p-safe" }),
  repo("r-new", "sample-kitelab", "agent-notebook", "A notebook interface for watching agents work step by step.", ["agents"], "beginner", [210, 1, 1], { license: "mit", pending: true }),
  repo("r-langchain", "langchain-ai", "langchain", "Building blocks for apps that connect language models to documents and tools.", ["agents", "llm", "tooling"], "intermediate", [130000, 0.01, 1500], { language: "Python", license: "mit" }),
  repo("r-llamaindex", "run-llama", "llama_index", "Connects language models to your own documents.", ["rag", "llm", "tooling"], "intermediate", [53000, 0.01, 1400], { language: "Python", license: "mit" }),
];
