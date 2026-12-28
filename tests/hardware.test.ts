import { describe, expect, it } from "vitest";
import { parameterCount } from "@/ingest/size";
import { COMPUTERS, computerLabel, findComputer, fitOf, formatGb, formatParams, largestModel, memoryNeeded, VERSIONS, verdict } from "@/lib/hardware";

const count = (id: string, rest: object = {}) => parameterCount({ id, tags: [], ...rest });
const files = (parameters: Record<string, number>) => ({ safetensors: { parameters } });

describe("parameterCount", () => {
  it("counts the parameters in the files", () => {
    expect(count("meta-llama/Meta-Llama-3-8B-Instruct", files({ BF16: 8_030_261_248 }))).toBe(8_030_261_248);
    expect(count("Qwen/Qwen4-35B-A3B", files({ BF16: 56_823_261_808, I64: 35 }))).toBe(56_823_261_808);
    expect(count("facebook/sam3", files({ F32: 859_922_360 }))).toBe(859_922_360);
    expect(count("unsloth/Muse-Glimmer-1.5-30B-GGUF", { gguf: { total: 27_854_794_240 }, tags: ["base_model:x/y"] })).toBe(27_854_794_240);
  });
  it("does not trust packed files", () => {
    expect(count("deepseek-ai/DeepSeek-V4.1-Flash", files({ BF16: 2e9, F8_E4M3: 204e9, I8: 557e9 }))).toBeUndefined();
    expect(count("a/Model-4bit", files({ U32: 1e9, BF16: 1e7 }))).toBeUndefined();
  });
  it("does not trust a number that contradicts the name", () => {
    expect(count("AtomicChat/Qwen4-35B-A3B-GGUF", { gguf: { total: 26_817_024 } })).toBeUndefined();
    expect(count("inclusionAI/Agent-35BA3B", files({ BF16: 1e9 }))).toBeUndefined();
    expect(count("x/SmolLM-135M", files({ F32: 134_515_008 }))).toBe(134_515_008);
    // "E2B", "6gb" and "4bit" are not sizes.
    expect(count("x/gemma-4-E2B-6gb-4bit", files({ BF16: 5e9 }))).toBe(5e9);
  });
  it("does not trust helper files, add-ons or missing numbers", () => {
    expect(count("AtomicChat/DeepSeek-GGUF", { gguf: { total: 114_925_568 }, tags: ["base_model:quantized:a/b"] })).toBeUndefined();
    expect(count("a/style", { ...files({ F32: 1e8 }), tags: ["lora"] })).toBeUndefined();
    expect(count("a/style", { ...files({ F32: 1e8 }), tags: ["base_model:adapter:a/b"] })).toBeUndefined();
    expect(count("a/b")).toBeUndefined();
    expect(count("a/b", files({}))).toBeUndefined();
  });
});

describe("memory estimates", () => {
  const rtx4060 = findComputer("rtx-4060")!;
  it("needs about 5, 10 and 18 GB for 8 billion parameters", () => {
    expect(VERSIONS.map((version) => formatGb(memoryNeeded(8e9, version)))).toEqual(["5.3 GB", "9.7 GB", "18 GB"]);
  });
  it("answers with the largest version that fits well", () => {
    expect(verdict(8e9, rtx4060)).toEqual({ fit: "yes", text: "Yes, it can run the 4-bit version." });
    expect(verdict(1e9, rtx4060).text).toBe("Yes, it can run the full version.");
    expect(verdict(11.5e9, rtx4060).fit).toBe("tight");
    expect(verdict(70e9, rtx4060)).toEqual({ fit: "no", text: "No. Even the 4-bit version needs about 46 GB, and yours can use about 8 GB." });
    expect(verdict(3e9, findComputer("ram-16")!).text).toMatch(/slow/);
  });
  it("agrees with the list of models that fit, for every computer", () => {
    for (const computer of COMPUTERS.flatMap(({ items }) => items)) {
      const most = largestModel(computer);
      expect(fitOf(most, VERSIONS[0], computer), computer.id).toBe("tight");
      expect(verdict(most + 1, computer).fit, computer.id).toBe("no");
    }
  });
  it("has unique ids and readable names", () => {
    const all = COMPUTERS.flatMap(({ items }) => items);
    expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
    expect(computerLabel(rtx4060)).toBe("RTX 4060 (8 GB)");
    expect(computerLabel(findComputer("rtx-5060-ti-16-gb")!)).toBe("RTX 5060 Ti 16 GB");
    expect(computerLabel(findComputer("ram-16")!)).toBe("Computer without a graphics card (16 GB RAM)");
    expect([350e6, 999.9e6, 1.5e9, 8e9, 56.8e9].map(formatParams)).toEqual(["350 million", "1 billion", "1.5 billion", "8 billion", "57 billion"]);
  });
});
