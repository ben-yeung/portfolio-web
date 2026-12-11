#!/usr/bin/env node
// Capture a site's hero (above the fold) as a webp for the projects gallery.
//
// Usage:
//   NODE_PATH=<kit>/node_modules node shot.cjs <url> <out.webp> [waitMs=6000] [light|dark]
//
// Needs `playwright-core` (no browser download) and Google Chrome installed:
//   npm i --prefix <kit> playwright-core
// The webp is encoded by Chrome itself, so no sharp/cwebp is needed.
const fs = require("fs");
const { chromium } = require("playwright-core");

const [, , url, out, wait = "6000", scheme = "light"] = process.argv;
if (!url || !out) {
	console.error("usage: node shot.cjs <url> <out.webp> [waitMs] [light|dark]");
	process.exit(1);
}

(async () => {
	const browser = await chromium.launch({ channel: "chrome", headless: true });
	const page = await browser.newPage({
		viewport: { width: 1512, height: 880 }, // matches existing gallery assets (~1.7:1)
		deviceScaleFactor: 1,
		colorScheme: scheme,
	});
	await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
	await page.waitForTimeout(Number(wait)); // let intro animations settle
	const png = await page.screenshot();

	// Re-encode PNG -> webp inside Chrome.
	const enc = await browser.newPage();
	const dataUrl = await enc.evaluate(async (b64) => {
		const img = new Image();
		img.src = "data:image/png;base64," + b64;
		await img.decode();
		const c = document.createElement("canvas");
		c.width = img.width;
		c.height = img.height;
		c.getContext("2d").drawImage(img, 0, 0);
		return c.toDataURL("image/webp", 0.82);
	}, png.toString("base64"));
	fs.writeFileSync(out, Buffer.from(dataUrl.split(",")[1], "base64"));
	if (process.env.PREVIEW_PNG) fs.writeFileSync(process.env.PREVIEW_PNG, png); // for eyeballing with Read
	await browser.close();
	console.log("saved", out);
})().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
