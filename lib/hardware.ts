/** What a visitor may have at home. `memory` is the graphics card's own, or for a Mac or a computer without one, its RAM. */
export interface Computer {
  id: string;
  name: string;
  kind: "gpu" | "mac" | "cpu";
  /** GB. */
  memory: number;
}

// Cards that also come with another amount of memory say which one is meant.
const NVIDIA: [name: string, memory: number][] = [
  ["RTX 5090", 32], ["RTX 5080", 16], ["RTX 5070 Ti", 16], ["RTX 5070", 12], ["RTX 5060 Ti 16 GB", 16], ["RTX 5060", 8], ["RTX 5050", 8],
  ["RTX 4090", 24], ["RTX 4080", 16], ["RTX 4070 Ti", 12], ["RTX 4070", 12], ["RTX 4060 Ti", 8], ["RTX 4060", 8],
  ["RTX 3090", 24], ["RTX 3080", 10], ["RTX 3070", 8], ["RTX 3060 Ti", 8], ["RTX 3060", 12], ["RTX 3050", 8],
  ["RTX 2060", 6], ["GTX 1660", 6], ["GTX 1650", 4],
];
const LAPTOP: typeof NVIDIA = [
  ["RTX 5090 laptop", 24], ["RTX 5080 laptop", 16], ["RTX 5070 laptop", 8], ["RTX 5060 laptop", 8], ["RTX 5050 laptop", 8],
  ["RTX 4090 laptop", 16], ["RTX 4080 laptop", 12], ["RTX 4070 laptop", 8], ["RTX 4060 laptop", 8], ["RTX 4050 laptop", 6],
  ["RTX 3060 laptop", 6], ["RTX 3050 laptop", 4], ["GTX 1650 laptop", 4],
];
const AMD: typeof NVIDIA = [
  ["RX 9070 XT", 16], ["RX 7900 XTX", 24], ["RX 7900 XT", 20], ["RX 7800 XT", 16], ["RX 7700 XT", 12], ["RX 7600", 8],
  ["RX 6800 XT", 16], ["RX 6700 XT", 12], ["RX 6600", 8],
];

const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");
const cards = (list: typeof NVIDIA) => list.map(([name, memory]): Computer => ({ id: slug(name), name, kind: "gpu", memory }));

export const COMPUTERS: { group: string; items: Computer[] }[] = [
  { group: "No graphics card", items: [8, 16, 32, 64].map((memory) => ({ id: `ram-${memory}`, name: "Computer without a graphics card", kind: "cpu", memory })) },
  { group: "NVIDIA, laptop", items: cards(LAPTOP) },
  { group: "NVIDIA, desktop", items: cards(NVIDIA) },
  { group: "AMD", items: cards(AMD) },
  { group: "Mac (M1 or newer)", items: [8, 16, 24, 32, 48, 64, 128].map((memory) => ({ id: `mac-${memory}`, name: "Mac", kind: "mac", memory })) },
  { group: "Another graphics card", items: [4, 6, 8, 12, 16, 24, 32, 48, 96].map((memory) => ({ id: `gpu-${memory}`, name: "Graphics card", kind: "gpu", memory })) },
];

const BY_ID = new Map(COMPUTERS.flatMap(({ items }) => items).map((computer) => [computer.id, computer]));
export const findComputer = (id: string | null | undefined): Computer | undefined => BY_ID.get(id ?? "");

export const computerLabel = ({ name, memory, kind }: Computer) => {
  // "RTX 5060 Ti 16 GB" already says it.
  if (name.endsWith(" GB")) return name;
  return `${name} (${memory} GB${kind === "cpu" ? " RAM" : ""})`;
};

/** Bytes per parameter in practice: compressed files keep some parts at a higher precision. */
export const VERSIONS = [
  { name: "4-bit version", about: "Smallest, slightly less accurate", bytes: 0.6 },
  { name: "8-bit version", about: "Close to the original", bytes: 1.1 },
  { name: "Full version", about: "16-bit, as it was trained", bytes: 2 },
] as const;
export type Version = (typeof VERSIONS)[number];

/** Working memory on top of the model itself. */
const OVERHEAD = 1.1;
/** The system and other programs share a Mac's or a computer's RAM. */
const USABLE = { gpu: 1, mac: 0.7, cpu: 0.6 };
const COMFORTABLE = 0.9;

export const memoryNeeded = (params: number, version: Version) => (params / 1e9) * version.bytes * OVERHEAD;
export const usableMemory = ({ kind, memory }: Computer) => memory * USABLE[kind];

/** The most parameters that fit in the smallest version. */
export const largestModel = (computer: Computer) => Math.floor((usableMemory(computer) / (VERSIONS[0].bytes * OVERHEAD)) * 1e9);

export type Fit = "yes" | "tight" | "no";
export function fitOf(params: number, version: Version, computer: Computer): Fit {
  // Compared as sizes, so this always agrees with the list of models that fit.
  const share = (params * version.bytes) / (largestModel(computer) * VERSIONS[0].bytes);
  if (share > 1) return "no";
  return share > COMFORTABLE ? "tight" : "yes";
}

/** The largest version that fits well, or else the largest that only just fits. */
export function bestVersion(params: number, computer: Computer): { version: Version; fit: Fit } | undefined {
  const fits = VERSIONS.map((version) => ({ version, fit: fitOf(params, version, computer) }));
  return fits.findLast(({ fit }) => fit === "yes") ?? fits.findLast(({ fit }) => fit === "tight");
}

/** The answer in one sentence, for the largest version that fits. */
export function verdict(params: number, computer: Computer): { fit: Fit; text: string } {
  const best = bestVersion(params, computer);
  const slow = computer.kind === "cpu" ? " Expect slow answers without a graphics card." : "";
  if (!best) {
    return { fit: "no", text: `No. Even the 4-bit version needs about ${formatGb(memoryNeeded(params, VERSIONS[0]))}, and yours can use about ${formatGb(usableMemory(computer))}.` };
  }
  const which = `the ${best.version.name.toLowerCase()}`;
  return best.fit === "yes"
    ? { fit: "yes", text: `Yes, it can run ${which}.${slow}` }
    : { fit: "tight", text: `Only just: ${which} fits, with little memory to spare.${slow}` };
}

/** "5.3 GB", "18 GB". */
export const formatGb = (gb: number) => `${gb < 10 ? Math.max(0.1, Math.round(gb * 10) / 10) : Math.round(gb)} GB`;
/** "8 billion", "1.5 billion", "350 million". */
export const formatParams = (params: number) =>
  params >= 999.5e6 ? `${Number((params / 1e9).toFixed(params < 10e9 ? 1 : 0))} billion` : `${Math.max(1, Math.round(params / 1e6))} million`;
