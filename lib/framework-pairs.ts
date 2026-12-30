import { findFramework, type Framework } from "./frameworks";

export interface FrameworkPair {
  /** Framework ids, in the order most people search for them. */
  ids: [string, string];
  /** The short answer: which one for whom. */
  answer: string;
  /** What sets them apart: a topic, then a sentence for each. */
  rows: [topic: string, first: string, second: string][];
  /** Whether they can be used together. */
  together: string;
}

/**
 * Comparisons people really look for, written by hand. Keep to what changes slowly, and add one only when there is
 * something useful to say: search engines treat pages made in bulk as spam.
 */
export const FRAMEWORK_PAIRS: FrameworkPair[] = [
  {
    ids: ["langchain", "llamaindex"],
    answer: "Pick LlamaIndex if your app mainly answers questions from documents. Pick LangChain if it does many different things, such as calling tools, talking to other services and switching between models.",
    rows: [
      ["Main idea", "A general toolkit with parts for almost any AI app.", "A toolkit built around reading, storing and searching your own data."],
      ["Working with documents", "Possible, but you choose and connect more of the parts yourself.", "Its strong side: many file readers and ways to search come ready-made."],
      ["Learning it", "Broad, so it takes time to learn which parts you need.", "Quick for a first question-and-answer app, with more to learn when you fine-tune the search."],
    ],
    together: "Yes. A common mix is LlamaIndex for finding the right passages, and LangChain or LangGraph for the steps around it.",
  },
  {
    ids: ["langchain", "langgraph"],
    answer: "They come from the same team and are not rivals. Start with LangChain for a simple assistant, and move to LangGraph when you must control each step, save progress or wait for a person's approval.",
    rows: [
      ["Main idea", "Ready-made parts and connections, with a quick way to create an agent.", "A graph you draw yourself: steps, choices and loops."],
      ["Control", "Less to decide, so less to write.", "You decide what happens after every step."],
      ["Long tasks", "Best for short ones.", "Can save its state, pause and carry on later."],
    ],
    together: "Yes, that is the normal way. LangChain's agents run on LangGraph, and LangGraph steps can use LangChain's connections.",
  },
  {
    ids: ["langgraph", "crewai"],
    answer: "Pick CrewAI to get a team of agents working quickly from plain descriptions. Pick LangGraph when the exact order of steps matters and you want to see and control all of it.",
    rows: [
      ["How you describe the work", "As steps connected by arrows.", "As agents with a role and a goal, and tasks to hand out."],
      ["First result", "Slower: you design the flow first.", "Faster: a few descriptions are enough to start."],
      ["When something goes wrong", "Easier to find, because each step is yours.", "Harder to follow, because the agents decide more among themselves."],
    ],
    together: "It is possible, for example a CrewAI team as one step inside a LangGraph flow, but most projects choose one.",
  },
  {
    ids: ["crewai", "openai-agents"],
    answer: "Pick the OpenAI Agents SDK for something small, with only a few ideas to learn. Pick CrewAI if you think of your task as a team of people with different jobs.",
    rows: [
      ["Main idea", "A crew of agents that share out tasks.", "Single agents that use tools and hand over to one another."],
      ["Amount to learn", "More concepts: crews, tasks, roles and flows.", "Very few building blocks."],
      ["Choice of models", "Made to work with models from many companies.", "Made for OpenAI's models first. Others can be connected."],
    ],
    together: "There is little reason to combine them, because both decide which agent works next.",
  },
  {
    ids: ["langchain", "pydantic-ai"],
    answer: "Pick Pydantic AI if you write typed Python and need answers in a strict format. Pick LangChain if you need many ready-made connections to other services.",
    rows: [
      ["Main idea", "A large collection of connections and parts.", "A small library that treats an AI answer like any other checked data."],
      ["Answers in a fixed format", "Supported, as one feature among many.", "The heart of the library: wrong formats are sent back to the model."],
      ["Size", "Large, with separate packages for each connection.", "Small, and close to ordinary Python."],
    ],
    together: "Possible, but both define agents and tools in their own way, so most projects settle on one.",
  },
  {
    ids: ["openai-agents", "google-adk"],
    answer: "Follow the models and cloud you already use: the OpenAI Agents SDK for OpenAI, and Google ADK for Gemini and Google Cloud. Google ADK includes more tools for testing and running agents.",
    rows: [
      ["Main idea", "A few simple building blocks.", "A fuller kit: build, try out, test and run."],
      ["Trying it out", "You run a script and read the recorded steps.", "It includes a local web page for chatting with your agent."],
      ["Running it for users", "You choose where and how.", "It is made to move easily to Google Cloud, and can run elsewhere."],
    ],
    together: "Usually not needed. Agents made with different kits can still talk to each other through open standards such as MCP and A2A.",
  },
  {
    ids: ["semantic-kernel", "agent-framework"],
    answer: "For a new project, start with Microsoft Agent Framework. It is Microsoft's follow-up to Semantic Kernel and AutoGen. Stay on Semantic Kernel only while an existing app depends on it.",
    rows: [
      ["Main idea", "Lets a language model call functions in software you already have.", "Agents, and workflows that connect several of them."],
      ["Place in Microsoft's plans", "The earlier project.", "The one new work goes into."],
      ["Programming languages", "C#, Python and Java.", "Python and .NET."],
    ],
    together: "They are meant to follow one another. Microsoft publishes a guide for moving from Semantic Kernel to Agent Framework.",
  },
  {
    ids: ["llamaindex", "haystack"],
    answer: "Pick LlamaIndex to get answers from your files quickly, with many ways to read and store them. Pick Haystack if you want a search system whose every step is clearly laid out and easy to replace.",
    rows: [
      ["Main idea", "Your data comes first: read it, index it, ask questions.", "A pipeline comes first: connected parts with clear inputs and outputs."],
      ["First result", "A few lines of code.", "A little more to set up, because you connect the parts yourself."],
      ["Changing things later", "You adjust or replace the defaults.", "You swap one part of the pipeline for another."],
    ],
    together: "Rarely. They solve the same problem, so choose the style you find easier to read.",
  },
  {
    ids: ["chroma", "qdrant"],
    answer: "Pick Chroma for learning, prototypes and small apps, because it starts inside your Python program. Pick Qdrant when you have a lot of data, need detailed filters, or several apps share one database.",
    rows: [
      ["Getting started", "Install the package and use it straight away.", "Usually you start a server first, for example with Docker."],
      ["Filters", "Simple ones on the details you store.", "Detailed ones, combined with the search itself."],
      ["Growing", "Can also run as a server.", "Made as a server from the start, and can be spread over several machines."],
    ],
    together: "No need: both do the same job. LangChain and LlamaIndex support both, so changing later is manageable.",
  },
  {
    ids: ["pytorch", "tensorflow"],
    answer: "If you are starting now, pick PyTorch: most new research and open models use it. Choose TensorFlow if your course, company or existing project already does.",
    rows: [
      ["Where you will meet it", "Research papers, open models and most new projects.", "Existing products, older courses, and apps on phones."],
      ["Writing code", "Feels like ordinary Python and is easy to check step by step.", "Mostly through Keras, whose short commands hide the details."],
      ["Using the finished model", "Often handed to another tool, such as vLLM, to serve it.", "Has its own long-standing tools for servers and the browser."],
    ],
    together: "Not in one model, but Keras can run on top of either, and models can often be converted.",
  },
  {
    ids: ["pytorch", "jax"],
    answer: "Pick PyTorch for most work: there are more examples, models and people to ask. Pick JAX for research or scientific computing where speed on large machines matters and you like a mathematical style.",
    rows: [
      ["Style", "Objects and steps, like most Python code.", "Pure functions that you transform, for example to get a derivative."],
      ["What is included", "A full toolkit for neural networks.", "The core only. Libraries such as Flax add neural networks."],
      ["Hardware", "Best known on NVIDIA graphics cards.", "Very much at home on Google's TPUs, and works on graphics cards."],
    ],
    together: "Not usually. You can move trained weights from one to the other with some work.",
  },
  {
    ids: ["ollama", "llama-cpp"],
    answer: "Pick Ollama if you want a model running in minutes. Pick llama.cpp if you want to set every option yourself, or run on small or unusual hardware.",
    rows: [
      ["Getting started", "Install it, then one command downloads and starts a model.", "You choose a program and a model file, and set the options."],
      ["Control", "Good defaults, with fewer settings.", "Almost everything can be changed."],
      ["Models", "From its own library, or GGUF files you bring.", "Any GGUF file, for example from Hugging Face."],
    ],
    together: "They are related: Ollama grew out of llama.cpp and uses the same kind of model files. You only need one of them.",
  },
  {
    ids: ["ollama", "vllm"],
    answer: "Pick Ollama for yourself on your own computer. Pick vLLM for many users at once on a server with strong graphics cards.",
    rows: [
      ["Made for", "One person, or a few.", "Many requests at the same time."],
      ["Hardware", "Laptops and desktops, also without a graphics card.", "Servers with graphics cards."],
      ["Setting up", "Minutes.", "Longer: you choose memory limits, model format and hardware."],
    ],
    together: "Often: people try models on their laptop with Ollama and use vLLM when they go live. Apps can talk to both in the same way as to OpenAI.",
  },
  {
    ids: ["vllm", "sglang"],
    answer: "Both are fast servers for open models. vLLM is the safer first choice, with wide support and many guides. Try SGLang when many of your requests start with the same text, or when you serve agents.",
    rows: [
      ["Known for", "Careful use of graphics card memory, and support for many models.", "Reusing work between requests that share text."],
      ["Support", "A very large community and many integrations.", "A smaller but active one."],
      ["How to choose", "Start here if you are unsure.", "Measure it with your own requests: the difference depends on them."],
    ],
    together: "No, you run one or the other. Both offer the same style of API as OpenAI, so testing both with one app is easy.",
  },
  {
    ids: ["vercel-ai", "mastra"],
    answer: "Pick the Vercel AI SDK to add a chat or AI feature to a website. Pick Mastra when you are building agents that need memory, longer workflows and tests.",
    rows: [
      ["Main idea", "The link between your website and any model.", "A full toolkit for agents in TypeScript."],
      ["The screen", "Its strong side: ready-made functions for chat pages.", "It leaves the page to you, or to the AI SDK."],
      ["Memory and workflows", "You add what you need.", "Included."],
    ],
    together: "Yes, very well. Mastra works with the AI SDK, so you can use one for the agent and the other for the page.",
  },
];

export const pairId = ([first, second]: [string, string]) => `${first}-vs-${second}`;
export const pairPath = ({ ids }: Pick<FrameworkPair, "ids">) => `/compare/${pairId(ids)}`;
export const pairFrameworks = ({ ids }: Pick<FrameworkPair, "ids">) => ids.map((id) => findFramework(id)!) as [Framework, Framework];
export const pairName = (pair: Pick<FrameworkPair, "ids">) => pairFrameworks(pair).map(({ name }) => name).join(" vs ");
export const pairsWith = (id: string) => FRAMEWORK_PAIRS.filter(({ ids }) => ids.includes(id));

/** The pair in an address. `swapped` when it names them the other way round. */
export function findPair(id: string): { pair: FrameworkPair; swapped: boolean } | undefined {
  for (const pair of FRAMEWORK_PAIRS) {
    if (pairId(pair.ids) === id) return { pair, swapped: false };
    if (pairId([pair.ids[1], pair.ids[0]]) === id) return { pair, swapped: true };
  }
}
