"use client";

import Link from "next/link";
import { bestVersion, computerLabel, COMPUTERS, fitOf, formatGb, formatParams, memoryNeeded, VERSIONS, verdict, type Fit } from "@/lib/hardware";
import { withFilters } from "@/lib/address";
import type { Filters } from "@/lib/filters";
import { field, panel, secondaryButton, sectionTitle, textLink } from "../ui";
import { Icon } from "./icons";
import { setComputer, useComputer } from "./use-computer";

const FITS: Record<Fit, { label: string; tone: string }> = {
  yes: { label: "Fits", tone: "text-tone-repo" },
  tight: { label: "Only just", tone: "text-foreground" },
  no: { label: "Too big", tone: "text-muted-foreground" },
};

function ComputerOptions() {
  return COMPUTERS.map(({ group, items }) => (
    <optgroup key={group} label={group}>
      {items.map((computer) => <option key={computer.id} value={computer.id}>{computerLabel(computer)}</option>)}
    </optgroup>
  ));
}

/** The visitor's computer. Changing it updates every answer on the page. */
export function ComputerSelect() {
  const computer = useComputer();
  return (
    <>
      <label htmlFor="computer" className="mb-1 block text-sm text-muted-foreground">Your graphics card or computer</label>
      <select id="computer" value={computer?.id ?? ""} onChange={(event) => setComputer(event.target.value)} className={field}>
        <option value="">Choose yours</option>
        <ComputerOptions />
      </select>
    </>
  );
}

/** The short answer for one model in a comparison. */
export function RunsOn({ params }: { params?: number }) {
  const computer = useComputer();
  if (!params) return "Size unknown";
  if (!computer) return <span className="text-muted-foreground">Choose your computer above</span>;
  const best = bestVersion(params, computer);
  const fit = best?.fit ?? "no";
  return (
    <span className="flex gap-1.5">
      <Icon name={best ? "check" : "x"} className={`mt-1 size-4 shrink-0 ${FITS[fit].tone}`} />
      {best
        ? `${fit === "yes" ? "Yes" : "Only just"}, the ${best.version.name.toLowerCase()}`
        : `No, needs about ${formatGb(memoryNeeded(params, VERSIONS[0]))}`}
    </span>
  );
}

/** On model pages: how much memory each version needs, and whether the visitor's computer has it. */
export function CanIRunIt({ params }: { params?: number | null }) {
  const computer = useComputer();
  if (!params) {
    return (
      <section aria-labelledby="can-i-run-it" className={`${panel} mt-6 p-5 sm:p-6`}>
        <h2 id="can-i-run-it" className={sectionTitle}>Can I run it?</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Size unknown. We could not find a reliable size for this model, so check its page on Hugging Face before downloading.
        </p>
      </section>
    );
  }

  const answer = computer && verdict(params, computer);
  return (
    <section aria-labelledby="can-i-run-it" className={`${panel} mt-6 p-5 sm:p-6`}>
      <h2 id="can-i-run-it" className={sectionTitle}>Can I run it?</h2>
      <div className="mt-3 grid gap-x-8 gap-y-5 lg:grid-cols-2">
        <div>
          <ComputerSelect />
          <div aria-live="polite">
            {answer ? (
              <p className="mt-3 flex gap-2 leading-relaxed font-semibold">
                <Icon name={answer.fit === "no" ? "x" : "check"} className={`mt-1 size-4.5 shrink-0 ${FITS[answer.fit].tone}`} />
                {answer.text}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Choose once. It is remembered in this browser only.</p>
            )}
          </div>
          {computer && (
            <Link href={withFilters("/trending", { type: "model", fits: computer.id })} className={`${textLink} mt-1 inline-block py-3 text-sm`}>
              See all models that fit
            </Link>
          )}
        </div>

        <table className="w-full self-start text-sm">
          <caption className="mb-1 text-left text-muted-foreground">Memory needed for {formatParams(params)} parameters</caption>
          <tbody>
            {VERSIONS.map((version) => {
              const fit = computer && FITS[fitOf(params, version, computer)];
              return (
                <tr key={version.name} className="border-t border-border">
                  <th scope="row" className="py-2.5 pr-3 text-left font-medium">
                    {version.name}
                    <span className="block text-xs font-normal text-muted-foreground">{version.about}</span>
                  </th>
                  <td className="py-2.5 text-right whitespace-nowrap">{formatGb(memoryNeeded(params, version))}</td>
                  {fit && <td className={`w-24 py-2.5 text-right font-medium whitespace-nowrap ${fit.tone}`}>{fit.label}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-muted-foreground">
        These are estimates for using the model, not training it. Long conversations need more. Smaller versions exist only if someone
        has made one; for text models, look for “GGUF” on Hugging Face. Some go below 4-bit: they need less memory, but are less accurate.
      </p>
    </section>
  );
}

/** The "Fits my computer" field of the filter form. Choosing one here is remembered as well. */
export function FitsField({ id, defaultValue }: { id: string; defaultValue?: string }) {
  return (
    <select id={id} name="fits" defaultValue={defaultValue ?? ""} onChange={(event) => event.target.value && setComputer(event.target.value)} className={field}>
      <option value="">Any size</option>
      <ComputerOptions />
    </select>
  );
}

/** One tap for returning visitors: keeps the other filters and adds the remembered computer. */
export function FitsMine({ filters }: { filters: Filters }) {
  const computer = useComputer();
  if (!computer || filters.fits) return null;
  return (
    <Link href={withFilters("/trending", { ...filters, type: "model", fits: computer.id })} title={computerLabel(computer)} className={secondaryButton}>
      Fits my computer
    </Link>
  );
}
