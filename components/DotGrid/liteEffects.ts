// Fallback for browsers that render without graphics acceleration (hardware acceleration
// turned off, blocked GPU drivers, VMs, remote desktops). There the CPU composites every
// frame, so backdrop blurs and full-screen canvas redraws can drag the whole page down.
//
// "Lite" needs BOTH signals, so nobody with a working GPU ever sees it:
//   1. frames are measurably slow over a sustained window, and
//   2. the browser reports that it has no accelerated graphics.
// A fast CPU without a GPU keeps the full effects; so does a GPU machine having a slow
// moment, or Safari's Low Power Mode (which caps rAF at 30fps).
//
// Once on, it sets <html data-effects="lite">. The CSS side lives in app/globals.css and
// DotControls.module.css; DotGrid lowers its canvas resolution and redraw rate.

const WARMUP_MS = 1000; // ignore hydration and the first frames
const WINDOW_MS = 2000; // how long frames must stay slow
const SLOW_FRAME_MS = 28; // average frame time above this (under ~36fps) counts as slow
const GAP_MS = 1500; // longer than this is a paused tab, not a slow frame

// Probed only after frames have proven slow, so fast machines never create this context.
function lacksAcceleration(): boolean {
	try {
		const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
		return !gl;
	} catch {
		return true;
	}
}

/**
 * Feed every requestAnimationFrame timestamp to the returned function. Calls `onLite` at
 * most once, when the page should switch to lite effects.
 */
export function createFrameMonitor(onLite: () => void): (ts: number) => void {
	let done = false;
	let first = -1;
	let last = -1;
	let windowStart = -1;
	let frames = 0;

	return (ts) => {
		if (done) return;
		if (first < 0) first = ts;
		const gap = ts - last;
		last = ts;
		if (ts - first < WARMUP_MS) return;
		if (windowStart < 0 || gap > GAP_MS) {
			windowStart = ts;
			frames = 0;
			return;
		}
		frames++;
		const elapsed = ts - windowStart;
		if (elapsed < WINDOW_MS) return;
		if (elapsed / frames > SLOW_FRAME_MS) {
			done = true; // the probe's answer won't change, so ask once
			if (lacksAcceleration()) {
				document.documentElement.dataset.effects = "lite";
				onLite();
			}
		}
		windowStart = ts;
		frames = 0;
	};
}
