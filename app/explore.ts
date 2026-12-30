import type { IconName } from "./components/icons";

export type ExploreLink = { href: string; label: string; text: string; icon: IconName };

/** The pages that are not lists of models, papers or repos. The menu shows them all and the home page these six. */
export const TOOLS: ExploreLink[] = [
  { href: "/frameworks", label: "Frameworks", text: "What LangChain, PyTorch and others do, and when to choose them", icon: "code" },
  { href: "/compare", label: "Compare models", text: "Up to three side by side", icon: "columns" },
  { href: "/compare/repos", label: "Compare repo growth", text: "See which project is growing faster", icon: "trendingUp" },
  { href: "/weekly", label: "Weekly digest", text: "The fastest growers of each week", icon: "calendar" },
  { href: "/spotted", label: "Spotted early", text: "Small projects we found before they grew", icon: "eye" },
  { href: "/guide", label: "Beginner's guide", text: "AI words and numbers in plain English", icon: "bookOpen" },
];

export const MORE: ExploreLink[] = [
  ...TOOLS,
  { href: "/guide#topics", label: "All topics", text: "Agents, vision, robotics and more", icon: "link" },
  { href: "/saved", label: "Saved items", text: "Your own list, kept in this browser", icon: "bookmark" },
  { href: "/about", label: "About", text: "How ModelPulse works and where its data comes from", icon: "shieldCheck" },
];
