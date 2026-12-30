import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ITEM_TYPES } from "@/lib/constants";
import { formatCompact, formatDate, formatNumber, formatOwners, itemPath, metricWord, tagLabel, tagPath, TYPE_INFO } from "@/lib/display";
import { languagePath, storedLanguage } from "@/lib/frameworks";
import { monthName, monthPath } from "@/lib/month";
import { getMonthly, getMonths } from "@/lib/queries";
import { listJsonLd, pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Breadcrumb } from "../../components/breadcrumb";
import { JsonLd } from "../../components/json-ld";
import { ShareLink } from "../../components/share-link";
import { pageTitle, panel, secondaryButton, sectionTitle } from "../../ui";

type Props = { params: Promise<{ month: string }> };

export const revalidate = 3600;
export const generateStaticParams = async () => (await getMonths()).slice(0, 1).map(({ month }) => ({ month }));

const load = cache((month: string) => getMonthly(month));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month } = await params;
  if (!(await load(month))) return {};
  return pageMetadata({
    title: `The State of AI in ${monthName(month)} | ModelPulse`,
    description: `The AI models, papers and open-source repos that grew most in ${monthName(month)}, how much was new, and the busiest topics.`,
    path: monthPath(month),
    image: `${monthPath(month)}/image`,
  });
}

/** One colour, with the number beside each bar, so it reads without a legend. */
function Bars({ title, rows }: { title: string; rows: { name: string; count: number; href: string }[] }) {
  if (!rows.length) return null;
  const most = Math.max(...rows.map(({ count }) => count));
  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <h2 className={sectionTitle}>{title}</h2>
      <ul className="mt-2">
        {rows.map(({ name, count, href }) => (
          <li key={name}>
            <Link href={href} prefetch={false} className="grid min-h-11 grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-sm hover:text-link">
              <span className="truncate">{name}</span>
              <span aria-hidden="true" className="h-3 rounded-r bg-(--line-1)" style={{ width: `${Math.max(2, (count / most) * 100)}%` }} />
              <span className="tabular-nums">{formatNumber(count)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function MonthlyPage({ params }: Props) {
  const { month } = await params;
  const report = await load(month);
  if (!report) notFound();
  const name = monthName(month);
  const groups = ITEM_TYPES.map((type) => ({ type, entries: report.entries.filter((entry) => entry.type === type) })).filter(({ entries }) => entries.length);
  const total = report.found.reduce((sum, { count }) => sum + count, 0);
  const late = report.since.getUTCDate() > 1;

  return (
    <div className="py-6 sm:py-8">
      <JsonLd data={listJsonLd(`The state of AI in ${name}`, monthPath(month), report.entries.map((entry) => ({ name: entry.title, path: itemPath(entry) })))} />
      <Breadcrumb steps={[["Monthly report", "/monthly"], [name, monthPath(month)]]} />
      <h1 className={`${pageTitle} mt-5`}>The state of AI in {name}</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        What grew most, how much was new, and the busiest topics{report.current && ". This month isn't over, so the numbers still change"}.
        {late && <> Our records start on {formatDate(report.since)}, so older projects count from that day.</>}
      </p>
      <div className="mt-5"><ShareLink link={siteUrl(monthPath(month))} label="Share this report" share={{ title: `The state of AI in ${name}` }} /></div>

      <section aria-label="New this month" className="mt-6">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[{ label: "New in total", count: total }, ...report.found.map(({ type, count }) => ({ label: `New ${TYPE_INFO[type].plural.toLowerCase()}`, count }))].map(({ label, count }) => (
            <div key={label} className={`${panel} px-4 py-3`}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-2xl font-semibold">{formatNumber(count)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-muted-foreground">Published in {name} and noticed by ModelPulse. Much more is published that nobody has liked or starred yet.</p>
      </section>

      <section className="mt-10">
        <h2 className={`${sectionTitle} mb-3`}>What grew most</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {groups.map(({ type, entries }) => (
            <div key={type} className={`${panel} min-w-0 p-5`}>
              <h3 className="font-semibold">{TYPE_INFO[type].plural}</h3>
              <ol className="mt-2">
                {entries.map((entry, index) => (
                  <li key={entry.id} className="relative flex gap-3 border-t border-border py-3 first:border-t-0">
                    <span aria-hidden="true" className="w-5 shrink-0 text-right text-muted-foreground tabular-nums">{index + 1}</span>
                    <div className="min-w-0">
                      <Link href={itemPath(entry)} prefetch={false} className="line-clamp-2 text-sm font-medium break-words after:absolute after:inset-0 hover:text-link">{entry.title}</Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">+{formatCompact(entry.growth)} {metricWord(type, entry.growth)}{entry.owners.length > 0 && ` · ${formatOwners(entry.owners)}`}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <Bars title="Busiest topics" rows={report.topics.map(({ tag, count }) => ({ name: tagLabel(tag), count, href: tagPath(tag) }))} />
        <Bars title="Languages of new repos" rows={report.languages.flatMap(({ name, count }) => {
          const language = storedLanguage(name.toLowerCase());
          return language ? [{ name, count, href: languagePath(language.id) }] : [];
        })} />
      </div>

      {(report.older || report.newer) && (
        <nav aria-label="Other months" className="mt-8 flex flex-wrap justify-between gap-3">
          {report.older && <Link href={monthPath(report.older)} className={secondaryButton}>{monthName(report.older)}</Link>}
          {report.newer && <Link href={monthPath(report.newer)} className={`${secondaryButton} ml-auto`}>{monthName(report.newer)}</Link>}
        </nav>
      )}
    </div>
  );
}
