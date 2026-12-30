import type { Language } from "./frameworks";

export interface FrameworkGuide {
  /** What it is, for someone who has never heard of it. */
  what: string;
  /** Finishes the sentence "Choose it when…". */
  when: string;
  docs: string;
  /** One command that installs it. Left out when installing depends on the computer. */
  install?: string;
}

/** Written by hand, by framework id. Keep to what changes slowly: no version numbers, prices or claims of being the best. */
export const FRAMEWORK_GUIDES: Record<string, FrameworkGuide> = {
  langchain: {
    what: "LangChain is a toolkit for building apps on top of language models. It has ready-made connections to many models, document stores and tools, so you can swap one part without rewriting the rest.",
    when: "you want to try out an idea quickly and like having many ready-made connections to pick from.",
    docs: "https://docs.langchain.com", install: "pip install langchain",
  },
  langgraph: {
    what: "LangGraph lets you draw an AI agent as a graph: each step is a box and the arrows decide what happens next. It can save its progress, so a long task can pause for a person and carry on later.",
    when: "your agent has several steps, loops or approvals, and you want to control exactly what happens in what order.",
    docs: "https://docs.langchain.com/oss/python/langgraph/overview", install: "pip install langgraph",
  },
  crewai: {
    what: "CrewAI organises AI agents like a team. You give each agent a role and a goal, such as researcher or writer, and they pass work to each other to finish a job.",
    when: "your task splits naturally into roles and you want to describe it in plain words.",
    docs: "https://docs.crewai.com", install: "pip install crewai",
  },
  "agent-framework": {
    what: "Microsoft Agent Framework is a toolkit for building AI agents and connecting several of them in a workflow, in Python or .NET. It brings together ideas from Microsoft's earlier projects, AutoGen and Semantic Kernel.",
    when: "you work in .NET or with Microsoft's cloud, or you are moving on from AutoGen.",
    docs: "https://learn.microsoft.com/en-us/agent-framework/", install: "pip install agent-framework",
  },
  "openai-agents": {
    what: "OpenAI Agents SDK is a small library for building agents that use tools and hand work to one another. It has only a few building blocks, and records each run so you can see what the agent did.",
    when: "you want something small to learn, and mainly plan to use OpenAI's models.",
    docs: "https://openai.github.io/openai-agents-python/", install: "pip install openai-agents",
  },
  "google-adk": {
    what: "Google ADK, short for Agent Development Kit, is Google's toolkit for building, testing and running AI agents. It includes a local web page where you can chat with your agent and follow its steps.",
    when: "you use Gemini or Google Cloud, or want testing tools included from the start.",
    docs: "https://adk.dev/", install: "pip install google-adk",
  },
  "pydantic-ai": {
    what: "Pydantic AI is an agent library from the makers of Pydantic, a popular tool for checking data in Python. It makes the model's answer fit a structure you define, and asks again when it doesn't.",
    when: "you need answers in a strict format, and like Python code with type hints.",
    docs: "https://pydantic.dev/docs/ai/overview/", install: "pip install pydantic-ai",
  },
  smolagents: {
    what: "smolagents is a small agent library from Hugging Face. Its agents can act by writing short pieces of Python code, instead of only choosing from a list of tools.",
    when: "you want simple code that you can read in full, or like working with open models.",
    docs: "https://huggingface.co/docs/smolagents", install: "pip install smolagents",
  },
  mastra: {
    what: "Mastra is a toolkit for building AI agents and workflows in TypeScript. Memory, tools and testing are included, so web developers don't need to switch to Python.",
    when: "your app is already written in TypeScript or JavaScript.",
    docs: "https://mastra.ai/docs", install: "npm create mastra@latest",
  },
  "semantic-kernel": {
    what: "Semantic Kernel is Microsoft's library for adding AI to existing software. It lets a language model call the functions you already have, in C#, Python or Java.",
    when: "you maintain an app that already uses it. For a new project, look at Microsoft Agent Framework first.",
    docs: "https://learn.microsoft.com/en-us/semantic-kernel/", install: "pip install semantic-kernel",
  },
  dspy: {
    what: "DSPy replaces hand-written prompts with code. You describe what goes in and what should come out, give a few examples and a way to score answers, and it searches for prompts that work better.",
    when: "you can measure how good an answer is, and are tired of adjusting prompts by hand.",
    docs: "https://dspy.ai", install: "pip install dspy",
  },

  llamaindex: {
    what: "LlamaIndex connects language models to your own documents. It reads files, splits and stores them, and finds the right passages when someone asks a question.",
    when: "your main goal is answering questions from PDFs, notes or company files.",
    docs: "https://developers.llamaindex.ai/python/framework/", install: "pip install llama-index",
  },
  haystack: {
    what: "Haystack is a Python toolkit for search and question answering. You connect parts such as a file reader, a search step and a model into a pipeline whose every step you can see.",
    when: "you are building a search system for real use and want clear, replaceable steps.",
    docs: "https://docs.haystack.deepset.ai", install: "pip install haystack-ai",
  },
  ragflow: {
    what: "RAGFlow is a ready-to-run app for asking questions about documents. It takes care with difficult files, such as scans and tables, and shows which passages an answer came from.",
    when: "you want a working system with its own screens instead of a library to code with.",
    docs: "https://ragflow.io/docs/",
  },
  chroma: {
    what: "Chroma is a database for AI search. It stores text as lists of numbers that capture its meaning, so it can find passages that are similar even when the words differ.",
    when: "you want the simplest start: it can run inside your Python program without a separate server.",
    docs: "https://docs.trychroma.com", install: "pip install chromadb",
  },
  qdrant: {
    what: "Qdrant is a search engine for finding things with a similar meaning. It is written in Rust, runs as its own server and can combine similarity with ordinary filters, such as date or price.",
    when: "you have a lot of data, or need filters and a server that several apps share.",
    docs: "https://qdrant.tech/documentation/", install: "docker run -p 6333:6333 qdrant/qdrant",
  },

  pytorch: {
    what: "PyTorch is a library for building and training neural networks, the technique behind most of today's AI. Researchers use it widely, and many other AI tools are built on it.",
    when: "you want to learn how models work, train your own, or follow the code of research papers.",
    docs: "https://docs.pytorch.org/docs/stable/index.html",
  },
  tensorflow: {
    what: "TensorFlow is Google's library for training neural networks and running them on servers, phones and in the browser. It is one of the oldest of its kind, with many courses and examples.",
    when: "you work on a project that already uses it, or follow a course that teaches it.",
    docs: "https://www.tensorflow.org/learn", install: "pip install tensorflow",
  },
  jax: {
    what: "JAX speeds up number-heavy Python code. You write it much like NumPy, and JAX works out the derivatives and compiles it to run fast on graphics cards and Google's TPUs.",
    when: "you do research or scientific computing and are comfortable with maths-style code.",
    docs: "https://docs.jax.dev", install: "pip install jax",
  },
  transformers: {
    what: "Transformers is Hugging Face's library for downloading and using pretrained models for text, images and sound. A few lines of code are enough to load a model from the Hugging Face Hub.",
    when: "you want to use or fine-tune an existing open model from Python.",
    docs: "https://huggingface.co/docs/transformers", install: "pip install transformers",
  },
  diffusers: {
    what: "Diffusers is Hugging Face's library for models that make images, video and sound. It gives many of them the same few commands, so you can switch between models easily.",
    when: "you want to generate or edit images from Python code.",
    docs: "https://huggingface.co/docs/diffusers", install: "pip install diffusers",
  },
  unsloth: {
    what: "Unsloth makes fine-tuning, which is teaching an existing model with your own examples, faster and lighter on memory. That puts it within reach of a single graphics card or a free online notebook.",
    when: "you want to adapt an open model to your own data on modest hardware.",
    docs: "https://unsloth.ai/docs", install: "pip install unsloth",
  },
  mlx: {
    what: "MLX is Apple's library for running and training models on Macs with Apple chips. The processor and graphics chip share the same memory there, and MLX is built around that.",
    when: "you have a Mac with an M-series chip and want to work with models on it.",
    docs: "https://ml-explore.github.io/mlx/", install: "pip install mlx",
  },

  vllm: {
    what: "vLLM runs language models on a server for many people at once. It handles requests together and uses graphics card memory carefully, and apps can talk to it the way they talk to OpenAI.",
    when: "you host an open model for a team or a product, on your own graphics cards.",
    docs: "https://docs.vllm.ai", install: "pip install vllm",
  },
  ollama: {
    what: "Ollama downloads and runs open models on your own computer. One command gives you a chat, and other apps on the computer can use the same model.",
    when: "you want to try AI privately on a laptop without much setup.",
    docs: "https://docs.ollama.com",
  },
  "llama-cpp": {
    what: "llama.cpp runs language models on ordinary computers, with or without a graphics card. It is written in C++ and uses compact GGUF files. Many desktop AI apps are built on it.",
    when: "you want full control, or need a model to run on small or unusual hardware.",
    docs: "https://github.com/ggml-org/llama.cpp#quick-start",
  },
  sglang: {
    what: "SGLang is a server for running language and vision models quickly. When many requests start with the same text, it reuses the work already done, which suits agents and long chats.",
    when: "you serve models to many users and your requests share a lot of text.",
    docs: "https://docs.sglang.io", install: "pip install sglang",
  },
  litellm: {
    what: "LiteLLM lets you call models from many different companies in one and the same way. It can also run as a gateway that keeps track of spending and switches to another model when one fails.",
    when: "you use more than one AI provider, or want limits on what a team spends.",
    docs: "https://docs.litellm.ai", install: "pip install litellm",
  },

  "vercel-ai": {
    what: "Vercel AI SDK is a TypeScript library for adding AI to websites and apps. It shows answers word by word as they arrive, and works with many model providers.",
    when: "you are building a chat or AI feature with Next.js, React, Vue or Svelte.",
    docs: "https://ai-sdk.dev/docs", install: "npm install ai",
  },
  comfyui: {
    what: "ComfyUI is a visual tool for making images and video with AI. You connect boxes on a canvas, each doing one step, and can save and share the whole recipe.",
    when: "you want fine control over image generation without writing code.",
    docs: "https://docs.comfy.org",
  },
  gradio: {
    what: "Gradio turns a Python function into a web page with buttons, text boxes and uploads. It is a common way to make demos of AI models, including many on Hugging Face Spaces.",
    when: "you want to show a model to others today and don't want to build a website.",
    docs: "https://www.gradio.app/docs", install: "pip install gradio",
  },
  langfuse: {
    what: "Langfuse records what happens inside an AI app: each prompt, answer, cost and delay. That helps you find out why an answer went wrong and test whether a change made things better.",
    when: "your AI app has real users and you need to see what it is doing.",
    docs: "https://langfuse.com/docs", install: "pip install langfuse",
  },
};

export const GROUP_EXPLAINED: Record<string, string> = {
  "agent-frameworks": "For building AI that carries out tasks in several steps and uses tools.",
  "data-frameworks": "For letting AI search your documents and answer from them.",
  "training-frameworks": "For creating models, or teaching existing ones something new.",
  "serving-frameworks": "For running models on your own computer or server.",
  "app-frameworks": "For turning a model into something people can use, and checking how it does.",
};

export const LANGUAGE_EXPLAINED: Record<Language["id"], string> = {
  python: "Python is the main language of AI. Most models are trained with it, and most research code is written in it, so new ideas usually appear here first.",
  typescript: "TypeScript is JavaScript with types. It is a common choice for AI features in websites, for agents that work with web services, and for developer tools.",
  javascript: "JavaScript runs in every browser, so it is used for AI chat pages, browser extensions and small tools that need no installation.",
  rust: "Rust is chosen where speed and low memory use matter: running models, search engines, and coding agents that work in the terminal.",
  go: "Go makes programs that are easy to install and handle many requests at once. In AI it is used for model servers, gateways and command-line tools.",
  cpp: "C++ gets the most out of the hardware. The engines that run models on laptops, phones and graphics cards are often written in it.",
  swift: "Swift is Apple's language for Mac and iPhone apps. AI projects in it often run models on the device itself, so your data can stay there.",
  java: "Java runs a lot of business software. AI projects in it help companies add models and agents to the systems they already have.",
};
