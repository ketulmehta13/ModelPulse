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
