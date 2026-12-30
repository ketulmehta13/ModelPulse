/** Programming languages the repo list can be narrowed to. `name` is how GitHub spells it. */
export const LANGUAGES = [
  { id: "python", name: "Python" },
  { id: "typescript", name: "TypeScript" },
  { id: "javascript", name: "JavaScript" },
  { id: "rust", name: "Rust" },
  { id: "go", name: "Go" },
  { id: "cpp", name: "C++" },
  { id: "swift", name: "Swift" },
  { id: "java", name: "Java" },
] as const;
export type Language = (typeof LANGUAGES)[number];
export const findLanguage = (id?: string): Language | undefined => LANGUAGES.find((language) => language.id === id);
/** From the way items store it. Undefined for languages that are not in the list. */
export const storedLanguage = (stack?: string | null): Language | undefined =>
  stack ? LANGUAGES.find(({ name }) => name.toLowerCase() === stack) : undefined;

export const FRAMEWORK_GROUPS = [
  { id: "agent-frameworks", name: "Agent frameworks" },
  { id: "data-frameworks", name: "Search and documents (RAG)" },
  { id: "training-frameworks", name: "Building and training models" },
  { id: "serving-frameworks", name: "Running models" },
  { id: "app-frameworks", name: "Apps and testing" },
] as const;
export type FrameworkGroup = (typeof FRAMEWORK_GROUPS)[number];
export const findGroup = (id?: string): FrameworkGroup | undefined => FRAMEWORK_GROUPS.find((group) => group.id === id);

export interface Framework {
  id: string;
  name: string;
  /** Its own repo, spelled as GitHub spells it: items are matched on it. */
  repo: string;
  group: FrameworkGroup["id"];
  /** GitHub topics that name it. */
  topics: string[];
  /** Finds it in a description. Left out when the name is also an ordinary word. */
  text?: RegExp;
}

/** Well-known AI frameworks. Ingest fetches these by name, because they are too old for a search for new repos. Archived ones are skipped. */
export const FRAMEWORKS: Framework[] = [
  { id: "langchain", name: "LangChain", repo: "langchain-ai/langchain", group: "agent-frameworks", topics: ["langchain", "langchain-python", "langchain-js"], text: /\blangchain\b/i },
  { id: "langgraph", name: "LangGraph", repo: "langchain-ai/langgraph", group: "agent-frameworks", topics: ["langgraph"], text: /\blanggraph\b/i },
  { id: "crewai", name: "CrewAI", repo: "crewAIInc/crewAI", group: "agent-frameworks", topics: ["crewai"], text: /\bcrewai\b/i },
  { id: "agent-framework", name: "Microsoft Agent Framework", repo: "microsoft/agent-framework", group: "agent-frameworks", topics: ["microsoft-agent-framework"], text: /\bmicrosoft agent framework\b/i },
  { id: "openai-agents", name: "OpenAI Agents SDK", repo: "openai/openai-agents-python", group: "agent-frameworks", topics: ["openai-agents", "openai-agents-sdk"], text: /\bopenai agents sdk\b/i },
  { id: "google-adk", name: "Google ADK", repo: "google/adk-python", group: "agent-frameworks", topics: ["google-adk", "adk-python"], text: /\bgoogle adk\b|\bagent development kit\b/i },
  { id: "pydantic-ai", name: "Pydantic AI", repo: "pydantic/pydantic-ai", group: "agent-frameworks", topics: ["pydantic-ai"], text: /\bpydantic[- ]?ai\b/i },
  { id: "smolagents", name: "smolagents", repo: "huggingface/smolagents", group: "agent-frameworks", topics: ["smolagents"], text: /\bsmolagents\b/i },
  { id: "mastra", name: "Mastra", repo: "mastra-ai/mastra", group: "agent-frameworks", topics: ["mastra", "mastra-ai"], text: /\bMastra\b/ },
  { id: "semantic-kernel", name: "Semantic Kernel", repo: "microsoft/semantic-kernel", group: "agent-frameworks", topics: ["semantic-kernel"], text: /\bsemantic[- ]kernel\b/i },
  { id: "dspy", name: "DSPy", repo: "stanfordnlp/dspy", group: "agent-frameworks", topics: ["dspy"], text: /\bdspy\b/i },

  { id: "llamaindex", name: "LlamaIndex", repo: "run-llama/llama_index", group: "data-frameworks", topics: ["llamaindex", "llama-index"], text: /\bllama[-_ ]?index\b/i },
  { id: "haystack", name: "Haystack", repo: "deepset-ai/haystack", group: "data-frameworks", topics: ["haystack", "haystack-ai"] },
  { id: "ragflow", name: "RAGFlow", repo: "infiniflow/ragflow", group: "data-frameworks", topics: ["ragflow"], text: /\bragflow\b/i },
  { id: "chroma", name: "Chroma", repo: "chroma-core/chroma", group: "data-frameworks", topics: ["chromadb"], text: /\bchroma ?db\b/i },
  { id: "qdrant", name: "Qdrant", repo: "qdrant/qdrant", group: "data-frameworks", topics: ["qdrant"], text: /\bqdrant\b/i },

  { id: "pytorch", name: "PyTorch", repo: "pytorch/pytorch", group: "training-frameworks", topics: ["pytorch"], text: /\bpytorch\b/i },
  { id: "tensorflow", name: "TensorFlow", repo: "tensorflow/tensorflow", group: "training-frameworks", topics: ["tensorflow"], text: /\btensorflow\b/i },
  { id: "jax", name: "JAX", repo: "jax-ml/jax", group: "training-frameworks", topics: ["jax"], text: /\bJAX\b/ },
  { id: "transformers", name: "Transformers", repo: "huggingface/transformers", group: "training-frameworks", topics: ["huggingface-transformers"], text: /\bhugging ?face transformers\b/i },
  { id: "diffusers", name: "Diffusers", repo: "huggingface/diffusers", group: "training-frameworks", topics: ["diffusers"], text: /\bdiffusers\b/i },
  { id: "unsloth", name: "Unsloth", repo: "unslothai/unsloth", group: "training-frameworks", topics: ["unsloth"], text: /\bunsloth\b/i },
  { id: "mlx", name: "MLX", repo: "ml-explore/mlx", group: "training-frameworks", topics: ["mlx"], text: /\bMLX\b/ },

  { id: "vllm", name: "vLLM", repo: "vllm-project/vllm", group: "serving-frameworks", topics: ["vllm"], text: /\bvllm\b/i },
  { id: "ollama", name: "Ollama", repo: "ollama/ollama", group: "serving-frameworks", topics: ["ollama"], text: /\bollama\b/i },
  { id: "llama-cpp", name: "llama.cpp", repo: "ggml-org/llama.cpp", group: "serving-frameworks", topics: ["llama-cpp", "llamacpp"], text: /\bllama\.?cpp\b/i },
  { id: "sglang", name: "SGLang", repo: "sgl-project/sglang", group: "serving-frameworks", topics: ["sglang"], text: /\bsglang\b/i },
  { id: "litellm", name: "LiteLLM", repo: "BerriAI/litellm", group: "serving-frameworks", topics: ["litellm"], text: /\blitellm\b/i },

  { id: "vercel-ai", name: "Vercel AI SDK", repo: "vercel/ai", group: "app-frameworks", topics: ["vercel-ai-sdk", "ai-sdk"], text: /\bvercel ai sdk\b/i },
  { id: "comfyui", name: "ComfyUI", repo: "Comfy-Org/ComfyUI", group: "app-frameworks", topics: ["comfyui"], text: /\bcomfyui\b/i },
  { id: "gradio", name: "Gradio", repo: "gradio-app/gradio", group: "app-frameworks", topics: ["gradio"], text: /\bgradio\b/i },
  { id: "langfuse", name: "Langfuse", repo: "langfuse/langfuse", group: "app-frameworks", topics: ["langfuse"], text: /\blangfuse\b/i },
];

export const FRAMEWORK_REPOS = FRAMEWORKS.map((framework) => framework.repo);
export const frameworkPath = (id: string) => `/frameworks/${id}`;
export const languagePath = (id: Language["id"]) => `/languages/${id}`;
export const findFramework = (id?: string): Framework | undefined => FRAMEWORKS.find((framework) => framework.id === id);
/** The framework whose own repo this is. */
export const frameworkOf = (sourceId: string): Framework | undefined => FRAMEWORKS.find((framework) => framework.repo === sourceId);

const plain = (text: string) => text.toLowerCase().replace(/[^a-z\d]/g, "");
/** The framework a search names in full, however it is spaced: "lang chain" finds LangChain. */
export const frameworkNamed = (q?: string): Framework | undefined =>
  q ? FRAMEWORKS.find(({ id, name }) => plain(q) !== "" && [plain(id), plain(name)].includes(plain(q))) : undefined;

/** Frameworks whose name starts with what was typed. */
export const frameworksStarting = (q: string): Framework[] =>
  plain(q).length > 1 ? FRAMEWORKS.filter(({ id, name }) => [plain(id), plain(name)].some((text) => text.startsWith(plain(q)))) : [];

/** The frameworks a repo names in its topics or description. A framework's own repo doesn't count as naming itself. */
export function frameworksIn(repo: { sourceId: string; title: string; description: string; tags: string[] }): string[] {
  const tags = new Set(repo.tags.map((tag) => tag.toLowerCase()));
  const text = `${repo.title} · ${repo.description}`;
  return FRAMEWORKS
    .filter((framework) => framework.repo !== repo.sourceId && (framework.topics.some((topic) => tags.has(topic)) || framework.text?.test(text)))
    .map((framework) => framework.id);
}
