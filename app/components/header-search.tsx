"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { container, iconButton, primaryButton } from "../ui";
import { HeaderPanel } from "./header-panel";
import { Icon } from "./icons";
import { SearchBox } from "./search-box";

/** Search from any page. The home page has a big search box, so there it waits until that is scrolled out of view. */
export function HeaderSearch() {
  const isHome = usePathname() === "/";
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    const box = isHome && document.querySelector("main form[role=search]");
    if (!box) return;
    // The header covers the top of the page, so what is under it counts as out of view.
    const observer = new IntersectionObserver(([entry]) => setPassed(!entry!.isIntersecting), { rootMargin: "-56px 0px 0px" });
    observer.observe(box);
    return () => observer.disconnect();
  }, [isHome]);

  return (
    // Keeps its place while hidden, so nothing in the header moves.
    <div className={isHome && !passed ? "invisible" : ""}>
      <HeaderPanel label="Search" buttonClass={iconButton} button={<Icon name="search" className="size-4.5" />}>
        <form action="/trending" role="search" aria-label="Search the site" data-focus className={`${container} flex gap-3 py-4`}>
          <SearchBox required aria-label="Search the whole site" placeholder="Name, topic or author" wrapperClass="min-w-0 flex-1" />
          <button className={primaryButton}>Search</button>
        </form>
      </HeaderPanel>
    </div>
  );
}
