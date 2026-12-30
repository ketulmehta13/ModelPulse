import { FEEDS, feedPath } from "@/lib/feed";
import { pageMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { Breadcrumb } from "../components/breadcrumb";
import { ShareLink } from "../components/share-link";
import { pageTitle, panel, sectionTitle, textLink } from "../ui";

export const metadata = pageMetadata({
  title: "RSS Feeds: Follow New AI Models, Papers and Repos | ModelPulse",
  description: "Follow ModelPulse in your news reader app. Free feeds for trending AI models, papers, repos and a weekly digest. No sign-up needed.",
  path: "/rss",
});

const READERS = [{ name: "Feedly", href: "https://feedly.com" }, { name: "Inoreader", href: "https://www.inoreader.com" }, { name: "NetNewsWire", href: "https://netnewswire.com" }];

export default function RssPage() {
  return (
    <div className="py-6 sm:py-8">
      <Breadcrumb steps={[["RSS feeds", "/rss"]]} />
      <h1 className={`${pageTitle} mt-5`}>Follow ModelPulse with RSS</h1>
      <p className="mt-2 max-w-3xl leading-relaxed">
        RSS brings new items from websites into one app, called a news reader. You don&apos;t give us your email address, and you can stop at any time.
      </p>

      <section className="mt-8">
        <h2 className={sectionTitle}>How to start</h2>
        <ol className="mt-2 max-w-3xl list-decimal space-y-2 pl-5 leading-relaxed">
          <li>
            Get a news reader. Popular ones are{" "}
            {READERS.map(({ name, href }, i) => (
              <span key={name}>{i > 0 && (i === READERS.length - 1 ? " and " : ", ")}<a href={href} target="_blank" rel="noopener" className={`${textLink} underline`}>{name}<span className="sr-only"> (opens in a new tab)</span></a></span>
            ))}{" "}(for Mac and iPhone).
          </li>
          <li>Copy the link of a feed below.</li>
          <li>In your news reader, choose to add or follow a feed, and paste the link.</li>
        </ol>
      </section>

      <section className="mt-8">
        <h2 className={`${sectionTitle} mb-3`}>Choose a feed</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {FEEDS.map(({ file, title, text }) => (
            <li key={file} className={`${panel} flex flex-col gap-4 p-5`}>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2">
                <ShareLink link={siteUrl(feedPath(file))} label="Copy feed link" />
                <a href={feedPath(file)} className={`${textLink} inline-flex min-h-11 items-center text-sm`}>Open<span className="sr-only"> {title}</span></a>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-3xl text-sm text-muted-foreground">The feeds update every few hours, and the weekly digest every Monday. If you open one here, you see code. That is normal: it is made for news readers.</p>
      </section>
    </div>
  );
}
