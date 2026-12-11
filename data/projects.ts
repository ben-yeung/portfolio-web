export type Project = {
	id: number;
	title: string;
	description: string;
	tech: string[];
	image: string;
	link: string;
};

export const projects: Project[] = [
	{
		id: 0,
		title: "/bentogether",
		description: "A live, multiplayer bento board. Share a link and collaborate on notes, tasks, polls, calendars, and more with live cursors and per-person permissions.",
		tech: ["Solid", "TypeScript", "Cloudflare Workers", "Durable Objects", "WebSockets"],
		image: "/assets/bentogether.webp",
		link: "https://github.com/ben-yeung/bentogether",
	},
	{
		id: 1,
		title: "/kumi-agents",
		description: "Landing page for a fictional agentic startup. A crew of agent cursors draws, types, and places the page content in parallel as it scrolls into view.",
		tech: ["React", "TypeScript", "Next.js", "Motion"],
		image: "/assets/kumi.webp",
		link: "https://github.com/ben-yeung/kumi-agents",
	},
	{
		id: 2,
		title: "/pelagos",
		description: "Marketing site for a fictional marine AI startup, set over a live ASCII ocean with sea life that reacts to scrolling and the cursor.",
		tech: ["React", "TypeScript", "Next.js", "Tailwind", "Motion"],
		image: "/assets/pelagos.webp",
		link: "https://github.com/ben-yeung/pelagos",
	},
	{
		id: 3,
		title: "/tanaka-gallery",
		description: "A minimal gallery template for an SF art curator. Stripe integration for demo purposes.",
		tech: ["React", "TypeScript", "Motion", "Stripe"],
		image: "/assets/tanaka.webp",
		link: "https://github.com/ben-yeung/tanaka-gallery",
	},
	{
		id: 4,
		title: "/obsidian-buddy",
		description: "A modular AI assistant plugin for Obsidian with permissioned reads/writes to your vault. Modules evolve through use, powered by OpenRouter.",
		tech: ["React", "TypeScript", "Obsidian", "OpenRouter"],
		image: "/assets/obsidian.webp",
		link: "https://github.com/ben-yeung/obsidian-buddy",
	},
	{
		id: 5,
		title: "/iron-fit-gym",
		description: "Website for Iron Fit Gym featuring Calendly integration, booking waiver flows, and custom trainer filtering.",
		tech: ["React", "TypeScript", "Next.js", "EmailJS", "Motion"],
		image: "/assets/ironfit.webp",
		link: "https://www.ironfittf.com/",
	},
	{
		id: 6,
		title: "/crumbs-starter-kit",
		description: "An open-source starter kit for building data visualization on the CRUMBS AWS Athena interface for AIxCC Finals.",
		tech: ["React", "TypeScript", "Next.js", "Tailwind"],
		image: "/assets/starter.webp",
		link: "https://aicyberchallenge.com/",
	},
	{
		id: 7,
		title: "/llm-request-viewer",
		description: "Interactive LLM request viewer displaying submission events, tasks, and requests using CRUMBS AWS Athena AIxCC Finals telemetry data.",
		tech: ["React", "TypeScript", "Next.js"],
		image: "/assets/llm.webp",
		link: "https://aicyberchallenge.com/",
	},
	{
		id: 8,
		title: "/reel-estates",
		description: "A concept real-estate site with a content-first twist: properties are marketed through short-form video reels.",
		tech: ["React", "TypeScript", "Next.js", "Motion"],
		image: "/assets/reels.webp",
		link: "https://github.com/ben-yeung/reel-estates",
	},
	{
		id: 9,
		title: "/openrouter-image-gen",
		description: "OpenRouter wrapped interface (web + CLI) to generate images from prompts with split prompt capabilities.",
		tech: ["React", "TypeScript", "Next.js", "OpenRouter"],
		image: "/assets/openrouter.webp",
		link: "https://github.com/ben-yeung/openrouter-image-gen",
	},
	{
		id: 10,
		title: "/novusys",
		description: "A web3 wallet provider built on ERC-4337 using social sign-in and recovery. MV3 Chrome Extension + Launch Landing Site",
		tech: ["🥇 Scaling ETH 2023 Finalist", "🥈 Gnosis Chain"],
		image: "/assets/novusys.webp",
		link: "https://github.com/novusys/novusys",
	},
	{
		id: 11,
		title: "/novusys-paymaster",
		description: "A React widget with a custom ERC-4337 paymaster allowing users to pay for entire transactions using Stripe or ERC-20 tokens.",
		tech: ["🥇 ETHGlobal Tokyo 2023 Finalist"],
		image: "/assets/paymaster.webp",
		link: "https://github.com/novusys/novusys-paymaster",
	},
];
