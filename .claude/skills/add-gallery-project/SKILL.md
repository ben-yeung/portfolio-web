---
name: add-gallery-project
description: Add one or more GitHub repos to the portfolio's Projects gallery (data/projects.ts + a hero screenshot in public/assets). Use when asked to add/feature a project, repo, or site in the gallery.
---

# Add a project to the gallery

Input: one or more GitHub repo names (default owner `ben-yeung`) or URLs.
Output: a hero `.webp` in `public/assets/` and an entry in `data/projects.ts` per repo.

## 1. Learn the repo (no clone needed first)

```bash
gh repo view ben-yeung/<repo> --json description,homepageUrl,url,isPrivate
gh api repos/ben-yeung/<repo>/readme --jq .content | base64 -d | head -120
gh api repos/ben-yeung/<repo>/contents/package.json --jq .content | base64 -d
```

For a monorepo, also read the `apps/*/package.json` files (`gh api repos/<o>/<r>/contents/apps`). Use `homepageUrl` as the live site; it is usually a Vercel deploy.

## 2. Screenshot the hero

**Use the deployed (Vercel) URL when there is one.** Don't host locally unless no deploy exists.

```bash
K=<scratchpad>/shotkit
npm i --silent --prefix $K playwright-core          # once per session; no browser download
NODE_PATH=$K/node_modules PREVIEW_PNG=$K/<slug>.png \
  node .claude/skills/add-gallery-project/shot.cjs <url> public/assets/<slug>.webp [waitMs] [light|dark]
```

- The helper drives the installed Google Chrome headlessly at 1512×880 (the same ratio as the existing assets) and encodes webp in Chrome. You don't need sharp or cwebp, and `sips` can't write webp.
- `waitMs` defaults to 6000. Raise it, for example to 9000, for pages with intro or build animations.
- Read the `PREVIEW_PNG` file to check the shot. Retake it if the hero is mid-animation, a cookie banner covers it, or it's empty.
- If the site has no deploy, clone it into the scratchpad with `gh repo clone ... -- --depth 1`. Then run `npm ci` and `npm run dev` there on a free port, screenshot `localhost`, and stop the server afterwards. Never pull or modify the user's own checkouts in `~/Github`.

## 3. Add the entry to `data/projects.ts`

```ts
{
	id: 0,
	title: "/<repo-name>",                 // leading slash, repo name
	description: "<1–2 sentences, ~120–160 chars, what it is + the hook>",
	tech: ["React", "TypeScript", "Next.js", "Motion"],
	image: "/assets/<slug>.webp",
	link: "https://github.com/ben-yeung/<repo>",  // or the live site for client work
},
```

- **Order:** put new projects at the top of the array, then renumber every `id` from 0 in order. The ids are only keys.
- **Tags:** take 3–5 from the actual dependencies and infra. Reuse the existing spellings: `React`, `TypeScript`, `Next.js`, `Tailwind`, `Motion` (for `motion` or `framer-motion`), `Stripe`, `OpenRouter`, `EmailJS`, `Python`, `MongoDB`. Lead with the framework. Name notable infra plainly, for example `Solid`, `Cloudflare Workers`, `Durable Objects`, `WebSockets`. Awards go in as emoji tags, for example `"🥇 ETHGlobal Tokyo 2023 Finalist"`.
- **Description voice:** plain and concrete. Say if it's a concept or a fictional brand, and avoid hype words. See the existing entries.

## 4. Verify

```bash
npx tsc --noEmit -p .
npx next dev -p 3200   # background; then open http://localhost:3200/#projects
```

Check that each new card shows its image, title, and tags, then stop the dev server. Commit only when asked.

## Env

The gallery needs no env vars. `.env` (gitignored) only holds `SPOTIFY_*` for `app/api/spotify/route.ts`.
