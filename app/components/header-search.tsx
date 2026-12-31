import { container, iconButton, primaryButton } from "../ui";
import { HeaderPanel } from "./header-panel";
import { Icon } from "./icons";
import { SearchBox } from "./search-box";

/** Search from any page without a search box of its own. Those mark theirs with `data-own-search`, and globals.css hides this one. */
export function HeaderSearch() {
  return (
    <div className="header-search">
      <HeaderPanel label="Search" buttonClass={iconButton} button={<Icon name="search" className="size-4.5" />}>
        <form action="/trending" role="search" aria-label="Search the site" data-focus className={`${container} flex gap-3 py-4`}>
          <SearchBox required aria-label="Search the whole site" placeholder="Name, topic or author" wrapperClass="min-w-0 flex-1" />
          <button className={primaryButton}>Search</button>
        </form>
      </HeaderPanel>
    </div>
  );
}
