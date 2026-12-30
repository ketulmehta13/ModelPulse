/** A word people can search for, and how many names have it. */
export type KnownWord = [word: string, count: number];

const WORD = /\p{L}{3,}/gu;
/** Too ordinary to be worth a search of their own. */
const ORDINARY = new Set("the and for with from that this how what why when who are can does not you your via into best new using use model models paper papers repo repos".split(" "));

export const wordsIn = (text: string): string[] => text.toLowerCase().match(WORD) ?? [];

/** How many letters must be added, removed, changed or swapped with their neighbour to turn one word into the other. */
export function distance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
}

/** The known word that a mistyped one most likely stands for. Short words allow one mistake, longer ones two. */
export function closestWord(word: string, known: KnownWord[]): string | undefined {
  if (word.length < 4) return undefined;
  const allowed = word.length < 6 ? 1 : 2;
  let best: { word: string; score: number; count: number } | undefined;
  for (const [candidate, count] of known) {
    if (candidate.length < 4 || Math.abs(candidate.length - word.length) > allowed) continue;
    const mistakes = distance(word, candidate);
    if (mistakes > allowed) continue;
    // People rarely get the first letter wrong.
    const score = mistakes + (candidate[0] === word[0] ? 0 : 0.5);
    if (!best || score < best.score || (score === best.score && count > best.count)) best = { word: candidate, score, count };
  }
  return best?.word;
}

/** Other searches to offer when one finds nothing: the same with its typing mistakes fixed, then its words one by one. */
export function otherSearches(q: string, known: KnownWord[]): string[] {
  const all = new Set(known.map(([word]) => word));
  const fixed = q.toLowerCase().replace(WORD, (word) => (all.has(word) ? word : closestWord(word, known) ?? word));
  const words = wordsIn(fixed);
  const single = words.length > 1 ? words.filter((word) => all.has(word) && !ORDINARY.has(word)) : [];
  return [...new Set([fixed, ...single])].filter((search) => search !== q.toLowerCase()).slice(0, 5);
}
