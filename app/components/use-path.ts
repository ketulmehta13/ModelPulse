import { usePathname } from "next/navigation";

/** The page's address. When Vercel rebuilds the home page after new data, Next.js calls it "/index" there. */
export function usePath(): string {
  const path = usePathname();
  return path === "/index" ? "/" : path;
}
