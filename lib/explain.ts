import type { AiTag, ItemType, Level } from "./constants";

/** Plain explanations for people new to AI, shared by the guide, lists, tags and item pages. */
export const TYPE_EXPLAINED: Record<ItemType, { what: string; use: string }> = {
  model: {
    what: "An AI model is a program that has learned patterns from huge amounts of data, so it can write, translate, recognise images or make them.",
    use: "Open its Hugging Face page to read what it does and how to run it. Some models have a demo you can try in the browser.",
  },
  paper: {
    what: "A research paper is where scientists explain a new idea and show how well it works. Many of the AI tools people use today began as one.",
    use: "Read the plain-English summary first, then the abstract. Papers on arXiv are free, but most have not been peer reviewed yet.",
  },
  repo: {
    what: "A repo (repository) is a project's folder of code, shared on GitHub so that anyone can read it. Many can be used in your own projects too.",
    use: "Start with the README on its GitHub page: it says what the project does and how to install it. Check the license before you build on it.",
  },
};

export const TAG_EXPLAINED: Record<AiTag, string> = {
  llm: "Large language models: AI that reads and writes text. They power chatbots, writing helpers and coding assistants.",
  vision: "AI that understands images and video, such as finding objects in a photo or reading text from a scan.",
  audio: "AI that works with sound: turning speech into text, reading text aloud, or making music.",
  agents: "AI that carries out tasks in several steps, using tools such as a web browser or code instead of only answering.",
  rag: "Retrieval-augmented generation: the AI looks things up in documents before it answers, so its answers can rest on real sources.",
  diffusion: "A way to generate images, video or sound by starting from random noise and cleaning it up step by step.",
  robotics: "AI that helps machines sense, move and act in the real world.",
  "open-weights": "Models whose trained files can be downloaded and run on your own computer or server. The license says what you may do with them.",
  "small-model": "Compact models made to run on laptops, phones or a single graphics card. They cost less to run and can work offline.",
  benchmark: "Standard tests that score AI systems on the same tasks, so they can be compared fairly.",
  dataset: "Collections of text, images or other examples used to train or test AI.",
  tooling: "Software that helps developers build, run, test or improve AI.",
  safety: "Work on keeping AI reliable, secure and hard to misuse.",
  multimodal: "AI that handles more than one kind of input or output, such as text and images together.",
};

export const METRIC_EXPLAINED: Record<ItemType, string> = {
  model: "Likes are given by people on Hugging Face. A fast rise means a model is catching attention now, not that it is the best one.",
  paper: "Upvotes are given by readers on Hugging Face's paper pages. A fast rise means a paper is being talked about, not that its results are proven.",
  repo: "Stars are how people bookmark a project on GitHub. A fast rise means developers are noticing it, not that the code has been checked.",
};

export const LEVEL_EXPLAINED: Record<Level, string> = {
  beginner: "Easy to follow without a technical background.",
  intermediate: "Easier if you know some coding or AI basics.",
  advanced: "Written for people who already work with AI.",
};

export const TERMS: { term: string; text: string }[] = [
  { term: "Parameters (7B, 70B)", text: "The numbers a model learns during training. 7B means 7 billion. More parameters can mean a more capable model, but it needs more memory to run." },
  { term: "Token", text: "A small piece of text, often a word or part of one. Models read and write in tokens, and paid services usually charge by them." },
  { term: "Context window", text: "How much text a model can take into account at once, counted in tokens. A longer window fits longer documents." },
  { term: "Training", text: "Teaching a model by showing it many examples. For large models it takes a lot of computing power." },
  { term: "Fine-tuning", text: "Training an existing model a little more on chosen examples, so it gets better at one job." },
  { term: "Inference", text: "Using a trained model to get an answer. This is what happens each time you send a message to a chatbot." },
  { term: "Quantized (GGUF, 4-bit)", text: "A model stored with less precise numbers, so it is smaller and fits on ordinary computers, usually with a small loss in quality." },
  { term: "Framework", text: "Ready-made code that developers build on instead of starting from nothing. LangChain, for example, helps connect a language model to documents and tools." },
  { term: "License", text: "The rules for using something. MIT and Apache-2.0 allow almost everything, including commercial use. Others set limits, so read it first." },
];
