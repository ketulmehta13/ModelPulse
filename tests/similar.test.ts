import { describe, expect, it } from "vitest";
import { closestWord, distance, otherSearches, type KnownWord } from "@/lib/similar";

const known: KnownWord[] = [["llama", 40], ["ollama", 9], ["qwen", 90], ["whisper", 12], ["chatgpt", 3], ["agents", 80], ["agent", 120], ["robot", 20], ["with", 200], ["rag", 9]];

describe("otherSearches", () => {
  it("counts typing mistakes", () => {
    expect(distance("qwen", "qwen")).toBe(0);
    expect(distance("chatgtp", "chatgpt")).toBe(1);
    expect(distance("", "abc")).toBe(3);
  });
  it("finds the word that was meant", () => {
    expect(closestWord("olama", known)).toBe("ollama");
    expect(closestWord("quen", known)).toBe("qwen");
    expect(closestWord("wisper", known)).toBe("whisper");
    expect(closestWord("banana", known)).toBeUndefined();
    expect(closestWord("rga", known)).toBeUndefined();
  });
  it("offers the corrected search, then its words", () => {
    expect(otherSearches("ChatGTP", known)).toEqual(["chatgpt"]);
    expect(otherSearches("wisper robot", known)).toEqual(["whisper robot", "whisper", "robot"]);
    // Every word is right, but nothing has them all.
    expect(otherSearches("qwen with robot", known)).toEqual(["qwen", "robot"]);
    expect(otherSearches("zzzzqq", known)).toEqual([]);
    expect(otherSearches("$(.*", known)).toEqual([]);
  });
});
