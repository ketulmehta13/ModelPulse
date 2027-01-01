import type { IconName } from "./components/icons";

export type ExploreLink = { href: string; label: string; text: string; icon: IconName };

/** The pages that are not lists of models, papers or repos. The home page shows these eight, the menu a few more. */
export const TOOLS: ExploreLink[] = [
  { href: "/ask", label: "Ask about AI", text: "A short answer in plain English, with its sources", icon: "message" },
  { href: "/stack", label: "Stack finder", text: "Four questions, and you know which tools to use", icon: "layers" },
  { href: "/cost", label: "Cost checker", text: "Am I paying too much for AI? Find a cheaper model", icon: "dollar" },
  { href: "/prices", label: "Prices and scores", text: "What AI models cost, which got cheaper, and how good they are", icon: "trendingUp" },
  { href: "/best", label: "Best for…", text: "Models and tools for coding, laptops, images and more", icon: "star" },
  { href: "/frameworks", label: "Frameworks", text: "What LangChain, PyTorch and others do, and when to choose them", icon: "code" },
  { href: "/compare", label: "Compare", text: "Models, repo growth or frameworks, side by side", icon: "columns" },
  { href: "/guide", label: "Beginner's guide", text: "AI words and numbers in plain English", icon: "bookOpen" },
];

const tool = (href: string) => TOOLS.find((link) => link.href === href)!;

/**
 * The "More" menu, short enough for a small phone. Left out on purpose: saved items have their own icon in the header,
 * the other comparisons are tabs on /compare, topics are in the guide, and RSS is in the footer.
 */
export const MORE: { heading: string; links: ExploreLink[] }[] = [
  { heading: "Find and choose", links: [tool("/ask"), tool("/stack"), tool("/best"), tool("/cost")] },
  {
    heading: "What's new",
    links: [
      { href: "/weekly", label: "Weekly digest", text: "The fastest growers of each week", icon: "calendar" },
      { href: "/monthly", label: "Monthly report", text: "The state of AI this month on one page", icon: "calendar" },
      { href: "/spotted", label: "Spotted early", text: "Small projects we found before they grew", icon: "eye" },
      tool("/prices"),
    ],
  },
  {
    heading: "Learn and compare",
    links: [
      tool("/compare"), tool("/frameworks"), tool("/guide"),
      { href: "/about", label: "About", text: "How ModelPulse works and where its data comes from", icon: "shieldCheck" },
    ],
  },
];
