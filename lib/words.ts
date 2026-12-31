/** Technical words that summaries can't always avoid, in plain English. Longer names come before the words inside them. */
const WORDS: [RegExp, string, string][] = [
  [/mixture[- ]of[- ]experts|\bMoE\b/i, "Mixture of experts", "A model made of many parts, of which only a few work on each word. That makes it faster than its full size suggests."],
  [/\b(active|activated) parameters|\bactive per token/i, "Active parameters", "The part of a model that works on each word. Fewer active parameters mean quicker answers."],
  [/\bparameters?\b/i, "Parameters", "The numbers a model learned during training. More can mean more capable, but it also needs more memory."],
  [/context (window|length)|token context/i, "Context window", "How much text a model can take into account at once. 1,000 tokens are about 750 English words."],
  [/\btokens?\b/i, "Token", "A piece of a word. Models read and write text in these pieces."],
  [/quanti[sz]\w+|\bGGUF\b|\blow-bit\b/i, "Quantization", "Storing a model's numbers less precisely, so it gets smaller and runs on ordinary computers."],
  [/fine-?tun\w+/i, "Fine-tuning", "Training a finished model a little more, so it gets better at one job."],
  [/\bpre-?train\w+/i, "Pretraining", "The first, long round of training, where a model learns from huge amounts of data."],
  [/post-training/i, "Post-training", "Extra training after the main round, which teaches a model to follow instructions."],
  [/reinforcement learning/i, "Reinforcement learning", "Learning by trying things and getting a reward for good results."],
  [/distill\w+/i, "Distillation", "Teaching a small model by letting it copy a bigger one."],
  [/\binference\b/i, "Inference", "Using a trained model to get an answer."],
  [/\btransformers?\b/i, "Transformer", "The design behind most of today's language models."],
  [/diffusion/i, "Diffusion", "Making a picture, video or sound by starting from noise and cleaning it up step by step."],
  [/multi-?modal/i, "Multimodal", "Works with more than text, such as pictures, sound or video."],
  [/retrieval-augmented|\bRAG\b|GraphRAG/i, "RAG", "The AI looks things up in documents before it answers."],
  [/knowledge graph/i, "Knowledge graph", "Facts stored as a web of things and how they are connected."],
  [/\bembeddings?\b|vector (search|database|representation)\w*/i, "Embedding", "Text or a picture turned into a list of numbers, so a computer can find things with a similar meaning."],
  [/\bMCP\b|Model Context Protocol/i, "MCP", "A common way to connect AI assistants to other programs and data."],
  [/\bagents?\b|\bagentic\b/i, "AI agent", "AI that carries out a task in several steps, using tools such as a browser or files."],
  [/zero-shot/i, "Zero-shot", "Doing a task without having seen examples of it first."],
  [/benchmark\w*/i, "Benchmark", "A standard test, so that AI systems can be compared."],
  [/baselines?\b/i, "Baseline", "An existing method that a new one is compared with."],
  [/checkpoints?\b/i, "Checkpoint", "A saved copy of a model at one moment of its training."],
  [/\bweights?\b/i, "Weights", "The file with everything a model has learned. With it, you can run the model yourself."],
  [/\bLoRA\b/i, "LoRA", "A small add-on file that teaches an existing model something new, such as a drawing style."],
  [/text-to-speech|\bTTS\b/i, "Text to speech", "Software that reads text aloud."],
  [/speech recognition|\bASR\b/i, "Speech recognition", "Software that writes down what someone says."],
  [/vision-language|\bVLMs?\b/i, "Vision-language model", "A model that understands both pictures and text."],
  [/\begocentric\b/i, "Egocentric", "Filmed from the wearer's own point of view."],
  [/\bembodied\b/i, "Embodied AI", "AI that acts in the real world through a body, such as a robot."],
  [/gaussian splatting/i, "Gaussian splatting", "Building a 3D scene out of many soft, coloured dots."],
  [/\bKV\b|\bcache\b/i, "Cache", "Results kept in memory so they don't have to be worked out again."],
  [/\bGPUs?\b/, "GPU", "The graphics card of a computer. AI runs much faster on it."],
  [/\bNPUs?\b/, "NPU", "A chip made for AI, found in newer phones and laptops."],
  [/\bAPIs?\b/, "API", "A way for one program to use another over the internet."],
  [/self-hosted/i, "Self-hosted", "You run it on your own computer or server, not on someone else's."],
  [/\bSDK\b|software development kit/i, "SDK", "A set of ready-made parts for building with a product."],
  [/command[- ]line|\bCLI\b/i, "Command line", "A window where you type commands instead of clicking."],
  [/open-?weights?\b/i, "Open weights", "Anyone can download the trained model. The license says what you may do with it."],
];
const SHOWN = 6;

export interface Word { word: string; meaning: string }

/** The technical words in a text, in the order they appear there. */
export function wordsIn(text: string, limit = SHOWN): Word[] {
  let left = text;
  const found: (Word & { at: number })[] = [];
  for (const [pattern, word, meaning] of WORDS) {
    const at = text.search(pattern);
    if (at < 0 || left.search(pattern) < 0) continue;
    found.push({ word, meaning, at });
    left = left.replace(new RegExp(pattern.source, `${pattern.flags}g`), " ");
  }
  return found.sort((a, b) => a.at - b.at).slice(0, limit).map(({ word, meaning }) => ({ word, meaning }));
}
