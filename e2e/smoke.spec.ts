import { expect, test, type Page } from "@playwright/test";

const fitsTheScreen = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("home leads to an item page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What's trending in AI");
  await expect(page.getByRole("heading", { name: "Trending models today" })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);

  const card = page.locator("main h3 a").first();
  const title = (await card.textContent())!;
  await card.click();

  await expect(page).toHaveURL(/\/models\/.+/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByRole("link", { name: "View on Hugging Face" })).toBeVisible();
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(2);
  expect(await fitsTheScreen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("the old address of a renamed project leads to its page", async ({ page }) => {
  await page.goto("/repos/sample-stacks-old-name-repo");
  await expect(page).toHaveURL(/\/repos\/sample-stacks-tinyserve-repo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("tinyserve");
  expect((await page.goto("/repos/no-such-repo"))!.status()).toBe(404);
});

test("filters open below their field and narrow the list", async ({ page }) => {
  await page.goto("/trending");
  const type = page.getByLabel("Type");
  await type.selectOption("model");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/type=model/);
  await expect(type).toHaveValue("model");

  // The list is drawn by the page, so its options have a place on screen.
  await page.getByLabel("Tag", { exact: true }).click();
  const field = (await page.getByLabel("Tag", { exact: true }).boundingBox())!;
  const option = (await page.locator("#tag option").first().boundingBox())!;
  expect(option.y).toBeGreaterThanOrEqual(field.y + field.height);

  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(page).toHaveURL(/\/trending$/);
  await expect(type).toHaveCount(1);
  await expect(type).toHaveValue("");
});

test("papers with code can be found and lead to it", async ({ page }) => {
  await page.goto("/papers");
  const cards = page.locator("main li:has(h3)");
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.getByRole("link", { name: "Has code" }).click();
  await expect(page).toHaveURL(/\/papers\?code=1$/);
  await expect(cards.filter({ hasNot: page.getByText("Code", { exact: true }) })).toHaveCount(0);
  expect(await cards.count()).toBeGreaterThan(0);

  // The choice stays when the order changes, and on the smallest phones nothing is cut off.
  await page.getByRole("link", { name: "Newest" }).click();
  await expect(page).toHaveURL(/sort=new&code=1|code=1&sort=new/);
  await page.setViewportSize({ width: 320, height: 700 });
  const tooWide = await page.locator("main li:has(h3), main nav a").evaluateAll(
    (boxes) => boxes.filter((box) => box.getBoundingClientRect().right > innerWidth - 15).length);
  expect(tooWide).toBe(0);

  await cards.first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/papers\/.+/);
  await expect(page.getByRole("link", { name: "Get the code" })).toHaveAttribute("href", /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
  expect(await fitsTheScreen(page)).toBe(true);

  await page.goto("/papers?code=1");
  await page.getByRole("link", { name: "Has code" }).click();
  await expect(page).toHaveURL(/\/papers$/);
  await expect(cards).toHaveCount(all);

  await page.goto("/trending");
  await page.getByLabel("Papers with code").check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/code=1/);
  await expect(page.getByLabel("Papers with code")).toBeChecked();
  await expect(cards.filter({ hasNot: page.getByText("Code", { exact: true }) })).toHaveCount(0);
});

test("newcomers find the guide, and the footer has ways to reach out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start with the beginner's guide" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("New to AI? Start here.");
  expect(await fitsTheScreen(page)).toBe(true);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", /^https:\/\/github\.com\//);
  await expect(footer.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", /linkedin\.com/);
  await expect(footer.getByRole("link", { name: "Email" })).toHaveAttribute("href", /^https:\/\/mail\.google\.com\/.*to=/);
});

test("the search box suggests items while typing", async ({ page }) => {
  await page.goto("/trending");
  const box = page.getByRole("combobox", { name: "Search" });
  const loaded = page.waitForResponse(/\/api\/suggest\?q=rout$/);
  await box.pressSequentially("rout");
  await loaded;
  const options = page.getByRole("option", { name: /rout/i });
  await expect(options.first()).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);

  await box.press("Escape");
  await expect(options.first()).toBeHidden();
  await expect(box).toHaveValue("rout");

  await box.press("ArrowDown");
  await expect(options.first()).toBeVisible();
  const title = (await options.first().locator(".truncate").first().textContent())!;
  await box.press("ArrowDown");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/(models|papers|repos)\/.+/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

  // A tap works as well, and so does the full search.
  await page.goto("/");
  await page.getByRole("combobox").pressSequentially("router");
  await options.first().click();
  await expect(page).toHaveURL(/\/(models|papers|repos)\/.+/);
  await page.goto("/");
  await page.getByRole("combobox").pressSequentially("router");
  await page.getByRole("button", { name: /See all results/ }).click();
  await expect(page).toHaveURL(/\/trending\?q=router/);
});

test("items can be saved, found again and moved to another browser", async ({ page, browser }) => {
  await page.goto("/saved");
  await expect(page.getByText("Nothing saved yet")).toBeVisible();

  await page.goto("/");
  const cards = page.locator("main li").filter({ has: page.getByRole("heading", { level: 3 }) });
  const [first, second] = [(await cards.nth(0).locator("h3").textContent())!, (await cards.nth(1).locator("h3").textContent())!];
  // Saving does not open the card.
  await cards.nth(0).getByRole("button", { name: /^Save / }).click();
  await cards.nth(1).getByRole("button", { name: /^Save / }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await fitsTheScreen(page)).toBe(true);

  await page.reload();
  await page.getByRole("link", { name: "Saved items, 2" }).click();
  await expect(page.locator("main h3")).toHaveText([second, first]);
  expect(await fitsTheScreen(page)).toBe(true);

  await expect(page.getByRole("link", { name: "Compare my 2 models" })).toHaveAttribute("href", /^\/compare\?m=[a-z\d-]+,[a-z\d-]+$/);

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy my list link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // A new context has its own storage, like another device.
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(other.locator("main h3")).toHaveText([second, first]);
  await other.getByRole("button", { name: "Add 2 items to my list" }).click();
  await expect(other.getByText("2 items, kept in this browser only")).toBeVisible();
  await other.reload();
  await expect(other.locator("main h3")).toHaveText([second, first]);

  // Removing keeps the card on screen until the next visit, so a slip can be undone.
  await other.getByRole("button", { name: `Save ${first}`, exact: true }).click();
  await expect(other.getByText("1 item, kept")).toBeVisible();
  await expect(other.locator("main h3")).toHaveCount(2);
  await other.reload();
  await expect(other.locator("main h3")).toHaveText([second]);
  await other.context().close();
});

test("the growth chart shows the last 30 days or everything", async ({ page }) => {
  await page.goto("/repos/langchain-ai-langchain-repo");
  const chart = page.getByRole("figure", { name: "Stars over time" });
  const days = chart.locator("tbody tr");
  const period = chart.getByRole("group", { name: "Period" });
  await expect(period.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(31);
  await period.getByRole("button", { name: "All" }).click();
  await expect(period.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(201);
  expect(await fitsTheScreen(page)).toBe(true);
  await period.getByRole("button", { name: "30 days" }).click();
  await expect(days).toHaveCount(31);

  // Too young for a choice.
  await page.goto("/models/sample-northlight-router-8b-instruct");
  await expect(page.getByRole("figure", { name: "Likes over time" })).toBeVisible();
  await expect(period).toHaveCount(0);
});

test("frameworks and languages have pages of their own", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.goto("/repos");
  await page.getByRole("link", { name: "AI frameworks explained" }).click();
  await expect(page).toHaveURL(/\/frameworks$/);
  await expect(page.locator("main li h3")).toHaveCount(32);
  await page.locator("main").getByRole("link", { name: "LangChain" }).click();
  await expect(page).toHaveURL(/\/frameworks\/langchain$/);
  await expect(page).toHaveTitle(/^What Is LangChain\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("LangChain");
  await expect(page.getByText("130,000 stars on GitHub")).toBeVisible();
  await expect(page.getByRole("figure", { name: "Stars over time" })).toBeVisible();
  await page.getByRole("button", { name: "Copy command" }).click();
  await expect(page.getByRole("button", { name: "Command copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("pip install langchain");

  // Useful before ingest has found it, too.
  await page.getByRole("link", { name: "LangGraph", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What is LangGraph?" })).toBeVisible();

  await page.goto("/frameworks/langchain");
  await page.locator("header").getByRole("link", { name: "Python" }).click();
  await expect(page).toHaveURL(/\/languages\/python$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trending Python AI projects");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/languages\/python$/);
  await page.getByRole("link", { name: "Search and filter them" }).click();
  await expect(page).toHaveURL(/\/repos\?stack=python$/);

  for (const path of ["/frameworks/nope", "/languages/cobol"]) expect((await page.request.get(path)).status()).toBe(404);
  const listed = await (await page.request.get("/sitemap-pages.xml")).text();
  for (const path of ["/frameworks", "/frameworks/llama-cpp", "/languages/cpp"]) expect(listed).toContain(`${path}</loc>`);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/frameworks", "/frameworks/agent-framework", "/frameworks/langchain", "/languages/typescript"]) {
      await page.goto(path);
      const tooWide = await page.locator("main li, main section, main nav, main pre").evaluateAll(
        (boxes) => boxes.filter((box) => box.getBoundingClientRect().right > innerWidth - 15).length);
      expect(tooWide, `${path} at ${width}`).toBe(0);
    }
  }
  expect(errors).toEqual([]);
});

test("repos that were spotted early have a record", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See all repos we spotted early" }).click();
  await expect(page).toHaveURL(/\/spotted$/);
  await expect(page.getByRole("region", { name: "Our record" })).toContainText(/\d+ of \d+ small repos/);
  const rows = page.locator("main ol li:has(h3)");
  expect(await rows.count()).toBeGreaterThan(1);
  const times = await rows.locator("p:first-child").first().textContent();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const tooWide = await page.locator("main li, main section").evaluateAll(
      (boxes) => boxes.filter((box) => box.getBoundingClientRect().right > innerWidth - 15).length);
    expect(tooWide, `at ${width}`).toBe(0);
  }
  await rows.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/repos\/.+/);
  await expect(page.getByText(/We first listed it on/)).toContainText(`It has grown ${times} since.`);
  await page.goto("/repos/langchain-ai-langchain-repo");
  await expect(page.getByText(/We first listed it on/)).toHaveCount(0);
});

test("an item can be shared from its page", async ({ page }) => {
  // A stand-in for the phone's share menu, which tests cannot open.
  await page.addInitScript(() => {
    const calls: ShareData[] = [];
    Object.assign(window, { calls });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => {
      calls.push(data);
      if (calls.length === 2) throw new DOMException("Closed", "AbortError");
      if (calls.length === 3) throw new DOMException("Refused", "NotAllowedError");
    } });
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.locator("main h3 a").first().click();
  await expect(page).toHaveURL(/\/models\/.+/);
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  const path = new URL(page.url()).pathname;
  const calls = () => page.evaluate(() => (window as unknown as { calls: ShareData[] }).calls);

  const share = page.getByRole("button", { name: "Share" });
  await share.click();
  await expect.poll(calls).toEqual([{ title, url: expect.stringMatching(new RegExp(`${path}$`)) }]);
  // Closing the menu changes nothing; a menu that fails is replaced by copying.
  await share.click();
  await expect.poll(async () => (await calls()).length).toBe(2);
  await expect(share).toBeVisible();
  await share.click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(path);
  expect(await fitsTheScreen(page)).toBe(true);
});

test("an owner can copy a working badge", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.locator("main h3 a").first().click();
  await page.getByText("Is this your model? Get a badge").click();
  const image = page.getByAltText("Preview of the badge");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(100);
  await page.getByRole("button", { name: "Copy code" }).click();
  await expect(page.getByRole("button", { name: "Code copied" })).toBeVisible();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toContain(`${await image.getAttribute("src")})](`);
  expect(code).toContain(new URL(page.url()).pathname);
  expect(await fitsTheScreen(page)).toBe(true);
  expect((await page.request.get("/badge/nope")).status()).toBe(404);
});

test("a visitor sees which models their computer can run", async ({ page }) => {
  await page.goto("/trending?q=Router-8B");
  await page.getByRole("link", { name: "Router-8B-Instruct" }).click();
  const panel = page.getByRole("region", { name: "Can I run it?" });
  await expect(panel.getByRole("row", { name: /Full version.*18 GB/ })).toBeVisible();
  await panel.getByLabel("Your graphics card or computer").selectOption("rtx-4060");
  await expect(panel.getByText("Yes, it can run the 4-bit version.")).toBeVisible();
  await expect(panel.getByRole("row", { name: /Full version.*Too big/ })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);

  // The choice is remembered, and leads to everything that fits.
  await page.reload();
  await expect(panel.getByText("Yes, it can run the 4-bit version.")).toBeVisible();
  await panel.getByRole("link", { name: "See all models that fit" }).click();
  await expect(page).toHaveURL(/fits=rtx-4060/);
  await expect(page.getByLabel("Runs on")).toHaveValue("rtx-4060");
  await expect(page.locator("main h3")).toHaveCount(3);
  expect(await fitsTheScreen(page)).toBe(true);

  await page.getByRole("link", { name: "Clear" }).click();
  await page.getByRole("link", { name: "Fits my computer" }).click();
  await expect(page.locator("main h3")).toHaveCount(3);

  await page.goto("/trending?q=Fewstep-XL");
  await page.getByRole("link", { name: "Fewstep-XL" }).click();
  await expect(panel.getByText(/Size unknown/)).toBeVisible();
});

test("a returning visitor sees what is new", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const news = page.getByRole("region", { name: /since your last visit/ });
  const label = page.locator("main").getByText("New to you");
  const cameHoursAgo = async (hours: number) => {
    await page.evaluate((ago) => localStorage.setItem("visit", `,${Date.now() - ago}`), hours * 3_600_000);
    await page.goto("/");
  };

  // Nothing extra on a first visit, nor on the next page of it.
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("visit"))).toMatch(/^,\d{13}$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Trending models today" })).toBeVisible();
  await expect(news).toHaveCount(0);
  await expect(label).toHaveCount(0);

  await page.locator("main h3 a", { hasText: "Router-8B-Instruct" }).locator("xpath=ancestor::li").getByRole("button", { name: /^Save / }).click();
  await cameHoursAgo(60);
  await expect(news.getByRole("heading")).toHaveText("6 new since your last visit");
  await expect(news).toContainText("3 models · 2 papers · 1 repo");
  await expect(news).toContainText("2 days ago");
  await expect(news.getByRole("link", { name: "Router-8B-Instruct" })).toBeVisible();
  await expect(label.first()).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);

  // Still there after looking at one, and the full list has the same number.
  await news.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/(models|papers|repos)\/.+/);
  await page.goBack();
  await news.getByRole("link", { name: "See all 6" }).click();
  await expect(page).toHaveURL(/\/trending\?since=\d{13}$/);
  await expect(page.locator("main h3")).toHaveCount(6);
  await expect(label).toHaveCount(6);
  await page.getByLabel("Type").selectOption("model");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator("main h3")).toHaveCount(3);
  expect(await fitsTheScreen(page)).toBe(true);

  // On the smallest phones too, where the page cuts off whatever is too wide instead of scrolling.
  await page.setViewportSize({ width: 320, height: 700 });
  await cameHoursAgo(60);
  await expect(label.first()).toBeVisible();
  const tooWide = await page.locator("main li:has(h3), main section[aria-labelledby] li").evaluateAll(
    (cards) => cards.filter((card) => card.getBoundingClientRect().right > innerWidth - 15).length);
  expect(tooWide).toBe(0);

  await cameHoursAgo(1);
  await expect(news.getByRole("heading")).toHaveText("Nothing new since your last visit");
  expect(errors).toEqual([]);
});

test("a visitor follows topics", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const forYou = page.getByRole("region", { name: "For you" });
  const inTopics = (names: string[]) => expect.poll(() => forYou.getByRole("list", { name: "Tags" }).evaluateAll(
    (lists, names) => lists.length > 0 && lists.every((list) => names.some((name) => list.textContent!.includes(name))), names)).toBe(true);

  await page.goto("/");
  await expect(forYou).toHaveCount(0);
  await page.getByRole("button", { name: "Choose your topics" }).click();
  const picker = page.getByRole("region", { name: "Your topics" });
  await picker.getByRole("button", { name: "Robotics" }).click();
  await inTopics(["Robotics"]);
  await picker.getByRole("button", { name: "Audio" }).click();
  await expect(forYou.locator("h3")).toHaveCount(6);
  await inTopics(["Robotics", "Audio"]);
  await picker.getByRole("button", { name: "Done" }).click();
  await expect(picker).toHaveCount(0);
  await expect(forYou).toContainText("Trending in Audio, Robotics.");
  expect(await fitsTheScreen(page)).toBe(true);

  // Remembered, counted among the news, and the same on the topic's own page.
  await page.evaluate(() => localStorage.setItem("visit", `,${Date.now() - 6.5 * 86_400_000}`));
  await page.reload();
  await expect(forYou.locator("h3")).toHaveCount(6);
  const mine = page.getByRole("link", { name: /in your topics$/ }).first();
  const count = parseInt((await mine.textContent())!);
  await mine.click();
  await expect(page).toHaveURL(/since=\d+&topics=audio%2Crobotics/);
  await expect(page.locator("main h3")).toHaveCount(Math.min(count, 24));
  await page.goto("/tag/audio");
  await page.getByRole("button", { name: "Following Audio" }).click();
  await expect(page.getByRole("button", { name: "Follow Audio" })).toBeVisible();

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await inTopics(["Robotics"]);
  await forYou.getByRole("link", { name: "See all in your topics" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your topics");
  await expect(page.getByText("Trending in Robotics.")).toBeVisible();
  expect(await page.locator("main h3").count()).toBeGreaterThan(1);

  await page.goto("/");
  await forYou.getByRole("button", { name: "Edit your topics" }).click();
  await picker.getByRole("button", { name: "Robotics", pressed: true }).click();
  await expect(forYou).toHaveCount(0);
  await picker.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: "Choose your topics" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("models can be compared side by side", async ({ page }) => {
  await page.goto("/trending?q=Router-8B");
  await page.getByRole("link", { name: "Router-8B-Instruct" }).click();
  await page.getByRole("link", { name: "Compare", exact: true }).click();
  await expect(page).toHaveURL(/\/compare\?m=sample-northlight-router-8b-instruct$/);

  // Enter takes the first match, and only models are offered.
  const box = page.getByRole("combobox", { name: "Add a model" });
  await box.pressSequentially("chartr");
  await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option")).toHaveCount(1);
  await box.press("Enter");
  await expect(page).toHaveURL(/router-8b-instruct,sample-lumen-chartreader-3b$/);
  await page.getByLabel("Your graphics card or computer").selectOption("rtx-4060");
  await expect(page.getByRole("row", { name: /Runs on your computer/ })).toContainText("Yes, the 4-bit version");
  await expect(page.getByRole("row", { name: /Smallest memory/ })).toContainText("Lowest");
  expect(await fitsTheScreen(page)).toBe(true);

  await box.pressSequentially("askf");
  await page.getByRole("option", { name: /AskFirst/ }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await expect(page.getByText("No, needs about 46 GB")).toBeVisible();
  await expect(page.getByText(/Three is the most/)).toBeVisible();

  await page.getByRole("link", { name: "Remove Router-8B-Instruct" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(2);

  await page.goto("/compare");
  await page.getByRole("link", { name: "Compare today's top 3" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await page.goto("/compare?m=nope,<script>");
  await expect(page.getByText(/no longer on ModelPulse/)).toBeVisible();
});

test("repos can be narrowed by language and framework", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const cards = page.locator("main li h3");
  const languages = page.getByRole("navigation", { name: "Programming language" });

  await page.goto("/repos");
  await expect(languages.getByRole("link", { name: "All languages" })).toHaveAttribute("aria-current", "true");
  await languages.getByRole("link", { name: "Rust" }).click();
  await expect(page).toHaveURL(/\/repos\?stack=rust$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rust repos");
  await expect(cards).toHaveText(["tinyserve"]);
  await expect(page.locator("main li:has(h3)")).toContainText("Rust");
  await page.getByRole("link", { name: "Newest" }).click();
  await expect(page).toHaveURL(/stack=rust&sort=new|sort=new&stack=rust/);
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(page).toHaveURL(/\/repos\?sort=new$/);

  // The framework comes first, then the repos that name it.
  await page.goto("/repos");
  await page.getByLabel("Framework").selectOption("langchain");
  await page.locator("main form").getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/framework=langchain/);
  await expect(page.getByLabel("Framework")).toHaveValue("langchain");
  const about = page.getByRole("region", { name: "About LangChain" });
  await expect(about).toContainText("130K stars");
  await expect(cards).toHaveCount(2);
  await languages.getByRole("link", { name: "Python" }).click();
  await expect(cards).toHaveText(["ragkit"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("LangChain in Python");
  await about.getByRole("link", { name: "Read about LangChain" }).click();
  await expect(page).toHaveURL(/\/frameworks\/langchain$/);
  await page.getByRole("link", { name: "More about its repo" }).click();
  await expect(page).toHaveURL(/\/repos\/langchain-ai-langchain/);
  await expect(page.getByRole("heading", { name: "New projects that mention LangChain" })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await page.getByRole("link", { name: "Agent frameworks" }).click();
  await expect(page).toHaveURL(/framework=agent-frameworks$/);
  await expect(cards).toHaveText(["langchain"]);

  // The search field here offers repos only, and a name in the main search leads to the framework too.
  await page.goto("/repos");
  await page.getByRole("combobox", { name: "Search repos" }).pressSequentially("router");
  await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option")).toHaveCount(1);
  await page.goto("/trending?q=lang+chain");
  await expect(about).toBeVisible();
  await page.goto("/repos?q=zzzz&stack=go");
  await expect(page.getByText("Nothing found.")).toBeVisible();

  // On a tall monitor the footer of a short page still ends at the bottom of the screen.
  await page.setViewportSize({ width: 2560, height: 1440 });
  const footer = (await page.getByRole("contentinfo").boundingBox())!;
  expect(footer.y + footer.height).toBeGreaterThanOrEqual(1439);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/repos", "/repos?framework=langchain", "/repos/langchain-ai-langchain-repo"]) {
      await page.goto(path);
      const tooWide = await page.locator("main li, main section, main form > *").evaluateAll(
        (boxes) => boxes.filter((box) => box.getBoundingClientRect().right > innerWidth - 15).length);
      expect(tooWide, `${path} at ${width}`).toBe(0);
    }
  }
  expect(errors).toEqual([]);
});

test("the growth of repos can be compared, shared and downloaded", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/repos/langchain-ai-langchain-repo");
  await page.getByRole("link", { name: "Compare growth" }).click();
  await expect(page).toHaveURL(/\/compare\/repos\?r=langchain-ai-langchain-repo$/);
  await expect(page.getByText("Now add a second repo")).toBeVisible();
  // One repo has a chart too, and a long history can be shown in full.
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("combobox", { name: "Add a repo" }).pressSequentially("ragkit");
  await page.getByRole("option").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("langchain vs ragkit");
  await expect(page.getByRole("columnheader", { name: "ragkit" }).first()).toBeVisible();

  // Both start at zero in "New stars"; the arrow keys go back in time.
  const chart = page.getByRole("img", { name: /^New stars since/ });
  await expect(chart).toHaveAccessibleName(/langchain: .+, ragkit: .+/);
  await chart.focus();
  const legend = page.locator("figure ul");
  const now = await legend.textContent();
  await page.keyboard.press("ArrowLeft");
  await expect(legend).not.toHaveText(now!);
  await page.getByRole("button", { name: "Total stars" }).click();
  await expect(page.getByRole("img", { name: /^Total stars/ })).toBeVisible();

  const picture = page.getByRole("link", { name: "Download as a picture" });
  const address = (await picture.getAttribute("href"))!;
  const image = await request.get(address);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", new RegExp(address.replace(/[?]/g, "\\?") + "$"));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect((await request.get("/compare/repos/image?r=nope,<b>")).status()).toBe(404);

  await page.getByRole("link", { name: "Remove langchain" }).click();
  await expect(page).toHaveURL(/\?r=sample-stacks-ragkit-repo$/);
  await expect(page.getByRole("link", { name: "Download as a picture" })).toHaveCount(0);
  await page.goto("/compare/repos?r=nope,<script>");
  await expect(page.getByRole("heading", { name: "Growing fast right now" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Compare repo growth");
  expect(await fitsTheScreen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("every page can be found from the header, on every screen", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const more = page.getByRole("navigation", { name: "Main" }).locator("summary");
  const panel = page.getByRole("navigation", { name: "Main" }).locator("details > div");

  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1024, 768], [1440, 900], [2560, 1440]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/papers");
    await more.click();
    const links = panel.getByRole("link");
    await expect(links).toHaveCount(12);
    // All of it fits, without scrolling, also on a small phone.
    await expect(links.first()).toBeInViewport({ ratio: 1 });
    await expect(links.last()).toBeInViewport({ ratio: 1 });
    expect(await fitsTheScreen(page), `menu at ${width}`).toBe(true);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }

  // The menu closes when a page opens, and on a tap elsewhere.
  await page.setViewportSize({ width: 390, height: 844 });
  await more.click();
  await panel.getByRole("link", { name: /^Weekly digest/ }).click();
  await expect(page).toHaveURL(/\/weekly/);
  await expect(panel).toBeHidden();
  await more.click();
  await page.getByRole("link", { name: "ModelPulse" }).first().click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("navigation", { name: "What would you like to do?" }).getByRole("link")).toHaveCount(8);

  // Search works from any page.
  await page.goto("/about");
  await page.locator('summary[aria-label="Search"]').click();
  const box = page.getByRole("combobox", { name: "Search the whole site" });
  await expect(box).toBeFocused();
  await box.pressSequentially("router");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/trending\?q=router/);
  expect(errors).toEqual([]);
});

test("the site is always dark, also for visitors who once chose light", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 11, 12)");
  await expect(page.getByRole("button", { name: /light and dark/ })).toHaveCount(0);
});

test("a search that finds nothing leads on", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    // The typing mistake is fixed, above the filters.
    await page.goto("/trending?q=langchian");
    const fixed = page.getByRole("status").getByRole("link", { name: "langchain", exact: true });
    await expect(fixed).toBeInViewport();
    expect(await fitsTheScreen(page)).toBe(true);
    await fixed.click();
    await expect(page).toHaveURL(/q=langchain$/);
    await expect(page.getByRole("region", { name: "About LangChain" })).toBeVisible();
  }
  // Without a likely word there are still ways on, and the question is filled in but not sent.
  await page.goto("/trending?q=zzzzqq");
  await expect(page.getByText("Check the spelling")).toBeVisible();
  await expect(page.getByRole("region", { name: "Trending now" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Popular topics" }).getByRole("link").first()).toBeVisible();
  await page.getByRole("region", { name: "Ask instead" }).getByRole("link").click();
  await expect(page.getByLabel("Your question")).toHaveValue("What is zzzzqq?");
  await expect(page.getByRole("region", { name: "Answer" })).toHaveCount(0);
  // A filter that hides every match is named as the reason.
  await page.goto("/trending?q=langchain&type=paper&license=mit");
  await page.getByRole("link", { name: "Search everything for" }).click();
  await expect(page).toHaveURL(/\/trending\?q=langchain$/);
});

test("every page has exactly one general search", async ({ page }) => {
  const icon = page.locator('header summary[aria-label="Search"]');
  const own = page.locator("main [data-own-search]").getByRole("combobox");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ["/", "/trending", "/trending?q=zzzz", "/repos", "/no-such-page"]) {
      await page.goto(path);
      await expect(own).toBeInViewport();
      await expect(icon).toBeHidden();
      // Not a second one after scrolling either.
      await page.evaluate(() => window.scrollTo(0, 1200));
      await expect(icon).toBeHidden();
    }
    // Moving between pages without a reload.
    const menu = page.getByRole("navigation", { name: "Main" });
    await page.goto("/");
    await menu.getByRole("link", { name: "Models" }).click();
    await expect(page).toHaveURL(/\/models$/);
    await expect(icon).toBeVisible();
    await expect(own).toHaveCount(0);
    await icon.click();
    await expect(page.getByRole("combobox", { name: "Search the whole site" })).toBeFocused();
    await menu.getByRole("link", { name: "Trending" }).click();
    await expect(own).toBeVisible();
    await expect(icon).toBeHidden();
  }
});

test("frameworks are compared on pages of their own", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/compare/frameworks");
  await expect(page.locator("main li h3")).toHaveCount(15);
  await page.locator("main").getByRole("link", { name: "LangChain vs LlamaIndex" }).click();
  await expect(page).toHaveURL(/\/compare\/langchain-vs-llamaindex$/);
  await expect(page).toHaveTitle(/^LangChain vs LlamaIndex: Which One/);
  await expect(page.getByRole("heading", { name: "Which one should you choose?" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^New stars since .+LangChain: .+LlamaIndex: / })).toBeVisible();
  await expect(page.getByRole("table", { name: "LangChain vs LlamaIndex in numbers" }).getByRole("cell", { name: /130,000/ })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/compare\/repos\/image\?r=langchain-ai-langchain-repo,run-llama-llama-index-repo$/);
  await page.getByRole("link", { name: "Add a third to the chart" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("langchain vs llama_index");

  // The other way round leads to the same page, and a pair without data still has its answer.
  await page.goto("/compare/llamaindex-vs-langchain");
  await expect(page).toHaveURL(/\/compare\/langchain-vs-llamaindex$/);
  await page.goto("/compare/ollama-vs-vllm");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ollama vs vLLM");
  await expect(page.getByRole("heading", { name: "Can you use them together?" })).toBeVisible();
  expect((await page.goto("/compare/ollama-vs-nothing"))!.status()).toBe(404);
  expect(await fitsTheScreen(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("the best models and tools for a job have a list", async ({ page }) => {
  await page.goto("/best");
  await expect(page.locator("main li h3")).toHaveCount(10);
  await page.getByRole("link", { name: "Best AI models for a small laptop" }).click();
  await expect(page).toHaveURL(/\/best\/models-for-small-laptop$/);
  await expect(page.getByRole("heading", { name: "Before you choose" })).toBeVisible();
  await expect(page.locator("main section ol li").first()).toContainText(/Needs about [\d.]+ GB/);
  await expect(page.getByText("nobody can pay to be here")).toBeVisible();
  await page.locator("main ol li h3 a").first().click();
  await expect(page).toHaveURL(/\/models\//);
});

test("the site can be followed with RSS", async ({ page, request, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/rss");
  await expect(page.locator('head link[type="application/rss+xml"]')).toHaveCount(5);
  await page.getByRole("button", { name: "Copy feed link" }).first().click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/feed\/all\.xml$/);
  for (const file of ["all", "models", "papers", "repos", "weekly"]) {
    const response = await request.get(`/feed/${file}.xml`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/rss+xml");
    // The browser's own reader finds no mistakes in the file.
    const { error, items } = await page.evaluate((text) => {
      const doc = new DOMParser().parseFromString(text, "application/xml");
      return { error: doc.querySelector("parsererror")?.textContent ?? "", items: doc.querySelectorAll("item").length };
    }, await response.text());
    expect(error).toBe("");
    if (file !== "weekly") expect(items).toBeGreaterThan(3);
  }
  expect((await request.get("/feed/nope.xml")).status()).toBe(404);
});

test("prices can be sorted and searched, and appear on the model's page", async ({ page }) => {
  await page.goto("/prices");
  await expect(page.getByText("Highest score", { exact: true })).toBeVisible();
  const changes = page.getByRole("region", { name: "Price changes in the last 30 days" });
  await expect(changes.getByRole("listitem")).toHaveCount(3);
  await changes.getByText("Price chart of Closed-Max").click();
  await expect(changes.getByRole("img", { name: /^Price of 1,000 answers went from/ })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  const list = page.locator("#list li");
  await page.getByRole("link", { name: "Cheapest" }).click();
  await expect(page).toHaveURL(/\/prices\?sort=price$/);
  await page.getByLabel("Model or company").fill("northlight");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/q=northlight&sort=price/);
  await expect(list).toHaveCount(1);
  expect(await fitsTheScreen(page)).toBe(true);
  await list.getByRole("link", { name: "Router-8B-Instruct" }).click();
  await expect(page.getByRole("region", { name: "Use it without a strong computer" })).toContainText("score of 1,390");
  await expect(page.getByRole("main")).toContainText("Trained further from AskFirst-70B by sample-kitelab.");
  await page.getByText("Hard words, explained").click();
  await expect(page.getByText("How much text a model can take into account at once.")).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await expect(page.getByRole("img", { name: /^Price of 1,000 answers went from/ })).toBeVisible();
  await page.getByRole("link", { name: "Compare", exact: true }).last().click();
  await expect(page.getByRole("row", { name: /1,000 answers through a service/ })).toContainText("About $");
  await page.goto("/prices?q=no-such-model");
  await expect(page.getByText("No model matches")).toBeVisible();
});

test("the cost checker finds a cheaper model and shares the result", async ({ page, request }) => {
  await page.goto("/cost");
  await page.getByLabel("Which model do you use?").selectOption({ label: "Closed-Max" });
  await page.getByLabel("How many answers a month?").fill("20000");
  await page.getByLabel("Coding", { exact: true }).check();
  await page.getByRole("button", { name: "Check my cost" }).click();
  await expect(page).toHaveURL(/m=sample-bigco%2Fclosed-max&n=20000&for=coding/);
  // 20,000 x (3,000 in at $10 + 800 out at $50) = $1,400, against $49.60 for Closed-Mini.
  const result = page.getByRole("region", { name: "You could save $1,350 a month" });
  await expect(result).toContainText("Closed-Max costs about $1,400 a month");
  await expect(result.getByRole("list", { name: "Cheaper models" }).getByRole("heading")).toHaveText(["Closed-Mini"]);
  await expect(page.getByLabel("How many answers a month?")).toHaveValue("20000");
  await expect(page.getByLabel("Coding", { exact: true })).toBeChecked();
  expect(await fitsTheScreen(page)).toBe(true);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  const picture = await request.get(new URL(image!).pathname + new URL(image!).search);
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toBe("image/png");
  await page.getByLabel("Which model do you use?").selectOption({ label: "Router-8B-Instruct" });
  await page.getByRole("button", { name: "Check my cost" }).click();
  await expect(page.getByRole("heading", { name: "You already pay a good price" })).toBeVisible();
  await page.goto("/cost?m=no-such-model");
  await expect(page.getByText("We have no price and score for that model.")).toBeVisible();
});

test("the stack finder gives tools for the answers", async ({ page }) => {
  await page.goto("/stack");
  for (const answer of ["Answers from my own documents", "Python", "I'm new to it", "On my own computer"]) await page.getByLabel(answer, { exact: true }).check();
  await page.getByRole("button", { name: "Find my tools" }).click();
  await expect(page).toHaveURL(/goal=documents&code=python&level=new&where=computer/);
  const tools = page.getByRole("region", { name: "Your tools" });
  await expect(tools.locator("ol h3")).toHaveText(["LlamaIndex", "Chroma", "Ollama"]);
  await expect(page.getByLabel("Python", { exact: true })).toBeChecked();
  expect(await fitsTheScreen(page)).toBe(true);
  await tools.getByRole("link", { name: "Ollama", exact: true }).click();
  await expect(page).toHaveURL(/\/frameworks\/ollama$/);
});

test("a question leads to pages that fit, also without the AI", async ({ page }) => {
  await page.goto("/ask");
  await page.getByLabel("Your question").fill("Is Ollama or vLLM easier?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  const answer = page.getByRole("region", { name: "Answer" });
  await expect(answer).toContainText("switched off");
  await expect(answer.getByRole("link", { name: "Ollama" })).toHaveAttribute("href", "/frameworks/ollama");
  await page.getByRole("button", { name: "How can I ask questions about my own PDFs?" }).click();
  await expect(answer.getByRole("heading", { level: 2 })).toHaveText("How can I ask questions about my own PDFs?");
  await expect(answer.getByRole("link", { name: /chatting with your documents/ })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
});

test("the monthly report shows the month and can be shared", async ({ page }) => {
  await page.goto("/monthly");
  await expect(page).toHaveURL(/\/monthly\/20\d\d-\d\d$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^The state of AI in \w+ 20\d\d$/);
  await expect(page.getByRole("heading", { name: "What grew most" })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  const image = await page.request.get(`${new URL(page.url()).pathname}/image`);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect((await page.request.get("/monthly/2020-01")).status()).toBe(404);
});

test("a saved item that jumps gets a dot until the list is opened", async ({ page }) => {
  await page.goto("/models");
  await page.locator("main li", { hasText: "Router-8B-Instruct" }).first().getByRole("button", { name: /^Save / }).click();
  await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("follow") ?? "{}").seen ?? {}).length)).toBe(1);
  const bookmark = page.getByRole("banner").getByRole("link", { name: /^Saved items, 1/ });
  await expect(bookmark).toHaveAccessibleName("Saved items, 1");

  // As if it had half its likes when they looked two days ago.
  await page.evaluate(() => {
    const follow = JSON.parse(localStorage.getItem("follow")!);
    for (const id in follow.seen) follow.seen[id] = [Math.round(follow.seen[id][0] / 2), Date.now() - 2.5 * 86_400_000];
    localStorage.setItem("follow", JSON.stringify({ ...follow, checked: 0 }));
  });
  await page.reload();
  await expect(bookmark).toHaveAccessibleName("Saved items, 1, 1 jumped since you last looked");
  await bookmark.click();
  const news = page.getByRole("region", { name: "Since you last looked" });
  await expect(news).toContainText("Jumped");
  await expect(news).toContainText("2 days ago");
  await expect(bookmark).toHaveAccessibleName("Saved items, 1");
  expect(await fitsTheScreen(page)).toBe(true);
});
