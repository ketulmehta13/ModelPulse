import { bestPath } from "./best";
import type { SearchParams } from "./filters";

/** The questions of the stack finder, in order. */
export const QUESTIONS = [
  { id: "goal", label: "What do you want to make?", options: [
    { id: "documents", label: "Answers from my own documents" },
    { id: "agent", label: "An assistant that does tasks" },
    { id: "chat", label: "A chat on my website or app" },
    { id: "local", label: "Just run AI on my own machine" },
    { id: "train", label: "Teach a model something new" },
    { id: "images", label: "Pictures or video" },
  ] },
  { id: "code", label: "What do you write code in?", options: [
    { id: "python", label: "Python" },
    { id: "typescript", label: "TypeScript or JavaScript" },
    { id: "none", label: "I don't write code" },
  ] },
  { id: "level", label: "How much have you done with AI?", options: [
    { id: "new", label: "I'm new to it" },
    { id: "some", label: "I've made a few things" },
    { id: "pro", label: "I build it for work" },
  ] },
  { id: "where", label: "Where should the AI model run?", options: [
    { id: "computer", label: "On my own computer" },
    { id: "server", label: "On our own server" },
    { id: "cloud", label: "With a paid service" },
  ] },
] as const;

type Question = (typeof QUESTIONS)[number];
export type Answers = { [Q in Question as Q["id"]]: Q["options"][number]["id"] };

/** The answers in an address, or null when one is missing or unknown. */
export function parseAnswers(params: SearchParams): Answers | null {
  const answers: Partial<Record<string, string>> = {};
  for (const { id, options } of QUESTIONS) {
    const value = params[id];
    if (!options.some((option) => option.id === value)) return null;
    answers[id] = value as string;
  }
  return answers as Answers;
}

export interface Pick {
  /** An id from lib/frameworks.ts. */
  framework: string;
  /** What it does in this stack. */
  role: string;
  why: string;
}
export interface Stack {
  picks: Pick[];
  /** Said first, when the answers don't fit together well. */
  note?: string;
  links: { href: string; label: string }[];
}

const pick = (framework: string, role: string, why: string): Pick => ({ framework, role, why });

const OLLAMA = pick("ollama", "Runs the model", "One command downloads a model and starts it. Your data stays on your computer.");
const VLLM = pick("vllm", "Runs the model", "Made for a server with graphics cards that answers many people at once.");
const LITELLM = pick("litellm", "Talks to the paid service", "One way to call models from many companies, so you can switch when prices change.");
const LANGFUSE = pick("langfuse", "Shows what happens", "Records every question, answer and cost, which you need once other people use it.");

const COMPARE = { price: { href: "/prices", label: "Compare model prices and scores" }, fits: { href: "/trending?type=model#fits", label: "See which models your computer can run" } };
const best = (id: string, label: string) => ({ href: bestPath(id), label });

function mainPicks({ goal, code, level }: Answers): Pick[] {
  const isNew = level === "new";
  switch (goal) {
    case "documents":
      if (code === "none") return [pick("ragflow", "The whole app", "A finished app with screens: upload files in your browser, then ask questions. Setting it up takes some help the first time.")];
      if (code === "typescript") return [
        pick("mastra", "Reads files and answers", "Has document search, memory and agents in one TypeScript toolkit."),
        pick("qdrant", "Stores what was read", "Finds the right passages quickly, and has a TypeScript library."),
      ];
      return [
        pick("llamaindex", "Reads files and answers", "Built for exactly this. A first version takes a few lines of code."),
        level === "pro" ? pick("qdrant", "Stores what was read", "Handles a lot of data and detailed filters, and runs as a server.") : pick("chroma", "Stores what was read", "Starts inside your Python program, with nothing else to set up."),
      ];
    case "agent":
      if (code === "typescript") return [pick("mastra", "Runs the assistant", "Tools, memory and longer workflows for TypeScript, all included.")];
      if (level === "pro") return [pick("langgraph", "Runs the assistant", "You decide what happens after every step, and it can stop to wait for a person.")];
      return [isNew
        ? pick("crewai", "Runs the assistant", "You describe roles and tasks in plain words, so there is little code to write.")
        : pick("openai-agents", "Runs the assistant", "Very few building blocks to learn, and it records each step so you can see what went wrong.")];
    case "chat":
      if (code === "python") return [
        pick("gradio", "The chat screen", "Makes a working chat page from a few lines of Python."),
        ...(isNew ? [] : [pick("pydantic-ai", "Asks the model", "Checks that every answer has the form your app expects.")]),
      ];
      return [pick("vercel-ai", "The chat screen and the model", "Ready-made parts for chat pages. Answers appear word by word, and you can change models easily.")];
    case "local": return [];
    case "train": return [
      pick("unsloth", "Trains the model", "Teaches an existing model your examples with much less memory. Its free notebooks are a good first try."),
      ...(isNew ? [] : [pick("transformers", "Loads and tests it", "The common way to load open models and try out the result.")]),
      ...(level === "pro" ? [pick("pytorch", "For full control", "Everything above is built on it. Use it directly when you change how the model itself works.")] : []),
    ];
    case "images": return code === "python" && !isNew
      ? [pick("diffusers", "Makes the pictures", "Use image and video models from Python, and combine them as you like.")]
      : [pick("comfyui", "Makes the pictures", "Connect boxes on a screen instead of writing code, and start from workflows that others share.")];
  }
}

/** Hand-written advice: the same answers always give the same tools, and nobody can pay to be named. */
export function findStack(answers: Answers): Stack {
  const { goal, code, level, where } = answers;
  const picks = mainPicks(answers);
  const talks = ["documents", "agent", "chat"].includes(goal);
  if (goal === "local" || talks) {
    if (where === "server") picks.push(VLLM);
    // llama.cpp gives professionals every setting. Everyone else is quicker with Ollama.
    else if (where === "computer" || goal === "local") picks.push(goal === "local" && level === "pro" ? pick("llama-cpp", "Runs the model", "Every setting is yours to change, and it runs on almost any hardware.") : OLLAMA);
    else if (code === "python" && level !== "new") picks.push(LITELLM);
  }
  if (talks && code !== "none" && (level === "pro" || where === "server")) picks.push(LANGFUSE);

  const notes = [
    goal === "local" && where === "cloud" && "A paid service runs the model for you, so there is nothing to install. The tool below is for running it yourself.",
    goal === "agent" && code === "none" && "Tools for building your own assistant still need a little code. If you would rather not write any, look at the finished ones in our list of open-source AI agents.",
    goal === "chat" && code === "none" && "Adding a chat to a website needs a little code, so ask a developer to help with this one.",
    goal === "train" && code === "none" && "Training needs a little Python, but you can start by changing a ready-made notebook.",
    goal === "train" && where === "computer" && "Training needs a strong graphics card. Without one, rent a computer online for a few hours.",
  ].filter((note) => note !== false);

  const links = [
    ...(goal === "documents" ? [best("tools-for-chatting-with-documents", "Popular tools for chatting with documents")] : []),
    ...(goal === "agent" ? [best("open-source-ai-agents", "Popular open-source AI agents")] : []),
    ...(goal === "images" ? [best("models-for-images-and-video", "Best models for images and video")] : []),
    ...(goal === "local" ? [best("tools-to-run-ai-locally", "More tools to run AI on your computer")] : []),
    ...(where === "cloud" && talks ? [COMPARE.price] : []),
    ...(where === "computer" || goal === "local" ? [COMPARE.fits] : []),
  ];
  return { picks, note: notes.join(" ") || undefined, links };
}
