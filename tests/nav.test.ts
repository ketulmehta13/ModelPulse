import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ now: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.now }));
const { Nav } = await import("@/app/nav");

const current = (address: string) => {
  path.now = address;
  return renderToStaticMarkup(createElement(Nav)).match(/<a[^>]*aria-current="page"[^>]*>/g)?.map((link) => /href="([^"]*)"/.exec(link)![1]);
};

it("marks the page in the menu, also when Vercel rebuilds the home page as /index", () => {
  expect(current("/")).toEqual(["/"]);
  expect(current("/index")).toEqual(["/"]);
  expect(current("/models")).toEqual(["/models"]);
});
