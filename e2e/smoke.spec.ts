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
