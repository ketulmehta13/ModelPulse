import type { IconName } from "./components/icons";

export type ExploreLink = { href: string; label: string; text: string; icon: IconName };

/** The pages that are not lists of models, papers or repos. The menu shows them all and the home page these eight. */
export const TOOLS: ExploreLink[] = [
  { href: "/ask", label: "Ask about AI", text: "A short answer in plain English, with its sources", icon: "message" },
  { href: "/stack", label: "Stack finder", text: "Four questions, and you know which tools to use", icon: "layers" },
  { href: "/prices", label: "Prices and scores", text: "What AI models cost and how good their answers are", icon: "dollar" },
  { href: "/best", label: "Best for…", text: "Models and tools for coding, laptops, images and more", icon: "star" },
  { href: "/frameworks", label: "Frameworks", text: "What LangChain, PyTorch and others do, and when to choose them", icon: "code" },
  { href: "/compare", label: "Compare", text: "Models, repo growth or frameworks, side by side", icon: "columns" },
  { href: "/monthly", label: "Monthly report", text: "The state of AI this month on one page", icon: "calendar" },
  { href: "/guide", label: "Beginner's guide", text: "AI words and numbers in plain English", icon: "bookOpen" },
];

export const MORE: ExploreLink[] = [
  ...TOOLS,
  { href: "/compare/repos", label: "Compare repo growth", text: "See which project is growing faster", icon: "trendingUp" },
  { href: "/compare/frameworks", label: "Framework vs framework", text: "LangChain or LlamaIndex? Short, clear answers", icon: "scale" },
  { href: "/weekly", label: "Weekly digest", text: "The fastest growers of each week", icon: "calendar" },
  { href: "/spotted", label: "Spotted early", text: "Small projects we found before they grew", icon: "eye" },
  { href: "/guide#topics", label: "All topics", text: "Agents, vision, robotics and more", icon: "link" },
  { href: "/saved", label: "Saved items", text: "Your own list. We mark what suddenly grows", icon: "bookmark" },
  { href: "/rss", label: "RSS feeds", text: "Follow the site in your news reader", icon: "rss" },
  { href: "/about", label: "About", text: "How ModelPulse works and where its data comes from", icon: "shieldCheck" },
];
