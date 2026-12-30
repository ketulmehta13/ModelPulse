import type { AiTag } from "./constants";

export interface BestList {
  id: string;
  type: "model" | "repo";
  /** Follows "Best" in the heading. */
  title: string;
  /** One line for cards and menus. */
  short: string;
  intro: string;
  /** What to look at before choosing. */
  tips: string[];
  /** Which items belong here. All conditions must hold. */
  match: {
    tags?: AiTag[];
    /** A computer from lib/hardware.ts that must be able to run it. */
    fits?: string;
    /** In the title or the text. */
    words?: RegExp;
    /** Repos that belong here whatever their text says, as GitHub spells them. */
    also?: string[];
  };
  /** The same in words, for "How we choose". */
  rule: string;
}

const MEMORY_TIP = "The memory shown is an estimate for the 4-bit version. Close other programs, because they use the same memory.";
const LICENSE_TIP = "Check the license before you use a model at work. Some allow private use only.";

/** Written by hand. Each list answers a question people really ask; the items come from the database. */
export const BEST_LISTS: BestList[] = [
  {
    id: "models-for-coding", type: "model", title: "open AI models for coding", short: "Models that write, explain and fix code",
    intro: "These models can write code, explain it and help you find mistakes. You can download them and use them in an editor, without sending your code to a company.",
    tips: [
      "Bigger models usually handle large projects better, but need far more memory. Start with one that fits your computer.",
      "Try it on a small task from your own work. That tells you more than any score.",
      LICENSE_TIP,
    ],
    match: { tags: ["llm"], words: /(?<!en)(?<!de)coder|\b(coding|programming|software engineering|code generation)\b|\b(write|writes|writing|generate|generates|generating) (computer |software )?code\b/i },
    rule: "language models whose name or summary says they are made or often used for code",
  },
  {
    id: "models-for-small-laptop", type: "model", title: "AI models for a small laptop", short: "Run on 8 GB of memory, no graphics card",
    intro: "You don't need an expensive computer to run AI yourself. These language models fit on an ordinary laptop with 8 GB of memory and no separate graphics card.",
    tips: [
      "Without a graphics card, answers appear slowly. Models under 3 billion parameters feel the quickest.",
      MEMORY_TIP,
      "The easiest way to start is a program such as Ollama, which downloads and runs a model with one command.",
    ],
    match: { tags: ["llm"], fits: "ram-8" },
    rule: "language models whose 4-bit version fits in a laptop with 8 GB of memory",
  },
  {
    id: "models-for-8gb-graphics-card", type: "model", title: "AI models for an 8 GB graphics card", short: "For gaming PCs, and Macs with 16 GB",
    intro: "Many gaming computers have a graphics card with 8 GB of memory, such as the RTX 4060 or RTX 3070. That is enough to run surprisingly capable language models at a good speed. They also fit on a Mac with an Apple chip and 16 GB.",
    tips: [
      "Long conversations use extra memory. Leave a gigabyte or two free.",
      "A model that fits fully on the card is much faster than one that spills over into normal memory.",
      LICENSE_TIP,
    ],
    match: { tags: ["llm"], fits: "gpu-8" },
    rule: "language models whose 4-bit version fits in 8 GB of graphics memory",
  },
  {
    id: "models-for-images-and-video", type: "model", title: "open AI models for making images and video", short: "Turn a description into a picture or clip",
    intro: "Type what you want to see, and these models draw it or make a short clip. Because they are open, you can run them on your own computer, without paying for each picture.",
    tips: [
      "Look at the examples on the model's page first. Styles differ a lot.",
      "Most need a good graphics card, and video needs much more memory than pictures. A visual tool such as ComfyUI helps you use them without code.",
      "Licenses for these models are often strict about selling what you make, so read them first.",
    ],
    match: { words: /\b(text|image|reference)s?[- ]to[- ](image|video)\b|\b(image|video)[- ](generation|editing|generator)\b|\b(generat|creat|mak|edit)(e|es|ing) (\w+[ -]){0,4}(images?|pictures?|videos?|clips?)\b/i },
    rule: "models whose summary says they make or edit pictures or video",
  },
  {
    id: "models-for-speech-to-text", type: "model", title: "AI models for turning speech into text", short: "Transcribe meetings, lessons and videos",
    intro: "These models listen to a recording and write down what is said. Run one yourself and private recordings never have to leave your computer.",
    tips: [
      "Check that your language is supported. Many models are much better at English.",
      "Test with your own recording: background noise and accents change the result a lot.",
      "Small models can often keep up with live speech on a normal laptop.",
    ],
    match: { tags: ["audio"], words: /speech[- ]recognition|speech[- ]to[- ]text|transcri(be|bes|bing|ption)|(speech|spoken \w+|audio) (in)?to (written )?text|\bASR\b/i },
    rule: "sound models whose summary says they write down speech",
  },
  {
    id: "models-for-text-to-speech", type: "model", title: "AI voice models for text to speech", short: "Read text aloud in a natural voice",
    intro: "These models read text aloud, in voices that sound close to a real person. They are used for audiobooks, videos and helping people who can't read a screen.",
    tips: [
      "Listen to the samples on the model's page: quality differs between languages.",
      "Some can copy a voice from a short recording. Only do that with the person's permission.",
      LICENSE_TIP,
    ],
    match: { tags: ["audio"], words: /text[- ]to[- ]speech|\bTTS\b|text (in)?to (natural |spoken |realistic |lifelike )*(speech|audio|voice)|voice cloning/i },
    rule: "sound models whose summary says they turn text into speech",
  },
  {
    id: "models-for-understanding-images", type: "model", title: "AI models that understand images", short: "Ask questions about photos, scans and charts",
    intro: "Show these models a photo, a scan or a chart, and ask about it. They can describe a scene, read text from a picture, or explain a diagram.",
    tips: [
      "For receipts and scans, look for a model that mentions documents or OCR, which means reading text from pictures.",
      "Check important details yourself. These models can describe things that are not there.",
      LICENSE_TIP,
    ],
    match: { tags: ["vision"], words: /\bimage[- ]text[- ]to[- ]text\b|\b(text and images?|images? and text|vision[- ]language|visual questions?|OCR)\b|\bunderstand(s|ing)? (\w+[ -]){0,3}(images?|photos?|pictures?)\b/i },
    rule: "models whose summary says they take in both pictures and text",
  },
  {
    id: "tools-for-chatting-with-documents", type: "repo", title: "open-source tools for chatting with your documents", short: "Ask questions about PDFs, notes and files",
    intro: "These projects let an AI look things up in your own files before it answers, a method called RAG. That makes answers easier to check, because they rest on your documents.",
    tips: [
      "Decide first if you want a finished app with screens, or a library to build with.",
      "Test with your hardest file, such as a scan or a table. That is where tools differ most.",
      "If your files are private, check whether it can work with a model on your own computer.",
    ],
    match: { tags: ["rag"] },
    rule: "open-source projects about searching documents with AI",
  },
  {
    id: "open-source-ai-agents", type: "repo", title: "open-source AI agents", short: "AI that does tasks in several steps",
    intro: "An AI agent doesn't only answer: it carries out a task step by step, using tools such as a browser, files or code. These are the most popular open-source projects for using or building one.",
    tips: [
      "Give an agent as little access as it needs. Start with a test folder, not your real files.",
      "Many need a key for a paid AI model, so set a spending limit first.",
      "Look at when the project was last updated. This field changes quickly.",
    ],
    match: { tags: ["agents"] },
    rule: "open-source projects about AI agents",
  },
  {
    id: "tools-to-run-ai-locally", type: "repo", title: "tools to run AI on your own computer", short: "Private, offline and without a subscription",
    intro: "With these projects, AI runs on your own computer. Your data stays with you, it works without internet once the model is downloaded, and there is no monthly fee.",
    tips: [
      "Check your computer first: every model page here has a \"Can I run it?\" box.",
      "For the simplest start, look for a project with an installer or a single command.",
      "Begin with a small model. You can always download a bigger one later.",
    ],
    match: { words: /\b(run|runs|running)\b[^.]{0,80}\b(locally|offline|on[- ]device)\b|\blocal(ly)? (LLMs?|AI models?|language models?|inference)\b|\bon your own (computer|machine|hardware)\b|\bon (Apple Silicon|consumer hardware|a laptop)\b/i, also: ["ollama/ollama", "ggml-org/llama.cpp", "ml-explore/mlx"] },
    rule: "open-source projects whose summary says they run AI on your own computer, and the best-known programs for it",
  },
];

export const BEST_SHOWN = 10;
/** Likes or stars an item needs, so that nobody is sent to something unknown. */
export const BEST_FLOOR = { model: 20, repo: 100 };
/** With fewer items a page is not worth finding in a search engine. */
export const BEST_MIN = 3;
export const bestPath = (id: string) => `/best/${id}`;
export const bestName = ({ title }: BestList) => `Best ${title}`;
export const findBest = (id?: string): BestList | undefined => BEST_LISTS.find((list) => list.id === id);

const REPACKAGED = /[-_. ](gguf|mlx|awq|gptq|exl2|fp8|fp16|bf16|bnb|int[48]|[48]-?bit|comfy(ui)?|onnx|nvfp4|q[2-8])(?![a-z]).*$/;

/** Leaves out repackaged copies of an item that is already in the list: "Qwen4-35B-GGUF" after "Qwen4-35B". */
export function withoutCopies<T extends { title: string }>(items: T[]): T[] {
  const names: string[] = [];
  return items.filter(({ title }) => {
    const full = title.toLowerCase();
    const name = full.replace(REPACKAGED, "");
    const isCopy = names.some((known) => name === known || (name !== full && name.startsWith(`${known}-`)));
    names.push(name);
    return !isCopy;
  });
}
