import { describe, expect, it } from "vitest";
import { BEST_LISTS, withoutCopies } from "@/lib/best";
import { escapeText, FEEDS, findFeed, rss } from "@/lib/feed";
import { findPair, FRAMEWORK_PAIRS, pairId, pairPath, pairsWith } from "@/lib/framework-pairs";
import { FRAMEWORK_REPOS, findFramework } from "@/lib/frameworks";
import { findComputer } from "@/lib/hardware";

describe("framework comparisons", () => {
  it("names two known frameworks, each pair once", () => {
    const pairs = FRAMEWORK_PAIRS.map(({ ids }) => [...ids].sort().join());
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const { ids, rows, answer, together } of FRAMEWORK_PAIRS) {
      expect(ids.every((id) => findFramework(id)), pairId(ids)).toBe(true);
      expect(ids[0]).not.toBe(ids[1]);
      expect(rows.length).toBeGreaterThanOrEqual(3);
      expect(Math.min(answer.length, together.length)).toBeGreaterThan(50);
    }
  });
  it("finds a pair in either order", () => {
    expect(findPair("langchain-vs-llamaindex")).toMatchObject({ swapped: false });
    const other = findPair("llamaindex-vs-langchain")!;
    expect(other.swapped).toBe(true);
    expect(pairPath(other.pair)).toBe("/compare/langchain-vs-llamaindex");
    expect(findPair("langchain-vs-nothing")).toBeUndefined();
    expect(pairsWith("ollama").map(pairPath)).toEqual(["/compare/ollama-vs-llama-cpp", "/compare/ollama-vs-vllm"]);
  });
});

describe("best-for lists", () => {
  const words = (id: string) => BEST_LISTS.find((list) => list.id === id)!.match.words!;
  it("uses known computers and repos, and says what to look at", () => {
    expect(new Set(BEST_LISTS.map(({ id }) => id)).size).toBe(BEST_LISTS.length);
    for (const { match, tips } of BEST_LISTS) {
      if (match.fits) expect(findComputer(match.fits)).toBeDefined();
      expect((match.also ?? []).every((repo) => FRAMEWORK_REPOS.includes(repo))).toBe(true);
      expect(tips.length).toBeGreaterThan(1);
    }
  });
  it("tells coding models from encoders and barcodes", () => {
    const coding = words("models-for-coding");
    for (const text of ["IteraCoder-4B", "It is good at coding tasks", "It can write code"]) expect(text).toMatch(coding);
    for (const text of ["stt-tinyasr-armenian-decoder", "Shape encoder", "Reads barcodes"]) expect(text).not.toMatch(coding);
  });
  it("tells speech apart by its direction", () => {
    expect("converts spoken audio into text").toMatch(words("models-for-speech-to-text"));
    expect("Automatic speech recognition model").toMatch(words("models-for-speech-to-text"));
    expect("converts text into natural-sounding audio").not.toMatch(words("models-for-speech-to-text"));
    expect("Text to speech model").toMatch(words("models-for-text-to-speech"));
    expect("Image text to text model").not.toMatch(words("models-for-images-and-video"));
    expect("Text to image model").toMatch(words("models-for-images-and-video"));
  });
  it("keeps the first of several copies, but not only by a shared start", () => {
    const titles = ["Qwen4-35B", "Qwen4-35B-GGUF", "qwen4-35b", "Qwen4-35B-Tuned-GGUF", "Speak-2.0", "Speak-2.0-nano", "Lone-3B-FP8"];
    expect(withoutCopies(titles.map((title) => ({ title }))).map(({ title }) => title)).toEqual(["Qwen4-35B", "Speak-2.0", "Speak-2.0-nano", "Lone-3B-FP8"]);
  });
});

describe("feeds", () => {
  it("is found by its file name", () => {
    expect(FEEDS.map(({ file }) => findFeed(`${file}.xml`)?.file)).toEqual(FEEDS.map(({ file }) => file));
    expect(findFeed("models")).toBeUndefined();
  });
  it("makes any text safe", () => {
    expect(escapeText('<b>"A" & B</b>\u0000\u000b\ud800')).toBe("&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;\ufffd");
  });
  it("writes entries with an address, a date and text a reader can show", () => {
    const xml = rss(FEEDS[0]!, [{ title: "A & <B>", path: "/repos/a?x=1&y=2", date: new Date("2026-12-30T10:00:00Z"), text: "1 < 2", categories: ["RAG"] }]);
    expect(xml).toContain("<title>A &amp; &lt;B&gt;</title>");
    expect(xml).toContain("/repos/a?x=1&amp;y=2</guid>");
    expect(xml).toContain("<pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate>");
    // Escaped twice: once as HTML, once as XML.
    expect(xml).toContain("&lt;p&gt;1 &amp;lt; 2&lt;/p&gt;");
    expect(xml).toContain("<category>RAG</category>");
  });
});
