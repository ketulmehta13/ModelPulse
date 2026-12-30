"use client";

import { usePathname } from "next/navigation";
import { container, iconButton, primaryButton } from "../ui";
import { HeaderPanel } from "./header-panel";
import { Icon } from "./icons";
import { useMainSearch } from "./main-search";
import { SearchBox } from "./search-box";

/** Pages with a big search box of their own. Known by address, so the icon does not flash while they load. */
const OWN_SEARCH = ["/", "/trending", "/repos"];

/** Search from any page. Next to a page's own search box it waits until that is scrolled out of view. */
export function HeaderSearch() {
  const path = usePathname();
  const main = useMainSearch();
  const hidden = main === "in view" || (OWN_SEARCH.includes(path) && main !== "passed");

  return (
    // Keeps its place while hidden, so nothing in the header moves.
    <div className={hidden ? "invisible" : ""}>
      <HeaderPanel label="Search" buttonClass={iconButton} button={<Icon name="search" className="size-4.5" />}>
        <form action="/trending" role="search" aria-label="Search the site" data-focus className={`${container} flex gap-3 py-4`}>
          <SearchBox required aria-label="Search the whole site" placeholder="Name, topic or author" wrapperClass="min-w-0 flex-1" />
          <button className={primaryButton}>Search</button>
        </form>
      </HeaderPanel>
    </div>
  );
}
