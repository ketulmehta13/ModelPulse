"use client";

import Link from "next/link";
import { useActionState } from "react";
import { EXAMPLES, QUESTION_MAX } from "@/lib/ask";
import { field, panel, primaryButton, sectionTitle, textLink } from "../ui";
import { askQuestion, type AskResult } from "./actions";

/** The answer with its source numbers as links. */
function Answer({ text, sources }: { text: string; sources: AskResult["sources"] }) {
  return text.split(/(\[\d+\])/).map((part, index) => {
    const number = Number(/^\[(\d+)\]$/.exec(part)?.[1]);
    const source = number ? sources[number - 1] : undefined;
    return source
      ? <Link key={index} href={source.path} prefetch={false} aria-label={`Source ${number}: ${source.title}`} className={`${textLink} px-0.5 text-sm`}>[{number}]</Link>
      : <span key={index}>{part}</span>;
  });
}

/** With an answer only the pages it names, under their own numbers. Without one, everything that was found. */
function toList({ answer, sources }: AskResult) {
  const numbered = sources.map((source, index) => ({ ...source, number: index + 1 }));
  const named = numbered.filter(({ number }) => answer?.includes(`[${number}]`));
  return named.length ? named : numbered;
}

export function AskForm({ start }: { start?: string }) {
  const [result, ask, waiting] = useActionState(askQuestion, null);
  return (
    <>
      <form action={ask} className="mt-6 max-w-3xl">
        <div className="flex flex-wrap gap-3">
          <input name="question" aria-label="Your question" placeholder="For example: which model can describe photos?" maxLength={QUESTION_MAX}
            key={result?.question} defaultValue={result?.question ?? start} autoComplete="off" className={`${field} min-w-0 flex-1 basis-full sm:basis-0`} />
          <button disabled={waiting} className={`${primaryButton} w-full disabled:cursor-wait disabled:opacity-60 sm:w-auto`}>{waiting ? "Thinking…" : "Ask"}</button>
        </div>
        <p className="mt-5 text-sm text-muted-foreground">Or try one of these:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button key={example} name="example" value={example} disabled={waiting}
              className="min-h-11 cursor-pointer rounded-card border border-border bg-card px-4 py-2 text-left text-sm transition-colors duration-150 hover:bg-muted disabled:cursor-wait disabled:opacity-60">
              {example}
            </button>
          ))}
        </div>
      </form>

      <div role="status">
        {waiting && <p className="mt-6 text-muted-foreground">Looking through our pages and writing an answer. This can take a few seconds.</p>}
        {!waiting && result && (
          <section aria-label="Answer" className={`${panel} mt-6 max-w-3xl p-5 sm:p-6`}>
            {result.question && <h2 className={`${sectionTitle} break-words`}>{result.question}</h2>}
            {result.answer && <p className="mt-3 leading-relaxed break-words whitespace-pre-line"><Answer text={result.answer} sources={result.sources} /></p>}
            {result.problem && <p className="mt-3 text-muted-foreground">{result.problem}</p>}
            {result.sources.length > 0 && (
              <>
                <h3 className="mt-5 font-semibold">{result.answer ? "Based on" : "Have a look at"}</h3>
                <ol className="mt-1 text-sm">
                  {toList(result).map(({ title, path, number }) => (
                    <li key={path} className="flex items-baseline gap-2">
                      <span aria-hidden="true" className="w-5 shrink-0 text-muted-foreground tabular-nums">{number}.</span>
                      <Link href={path} prefetch={false} className={`${textLink} min-w-0 py-2.5 break-words`}>{title}</Link>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}
